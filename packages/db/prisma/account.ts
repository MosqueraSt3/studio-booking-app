/**
 * Changes the sign-in email and password of someone on the team and closes their open sessions, or adds an
 * ADMIN account. One account per person: the audit log cannot tell apart two people sharing one.
 * Asks for everything in the terminal, so the password never ends up in a file or the shell history:
 *
 *   DATABASE_URL=... pnpm --filter @studio/db account
 */
import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

const prisma = new PrismaClient();

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: true });

const askHidden = async (question: string) => {
  process.stdout.write(question);
  hidden = true;
  const answer = await rl.question('');
  hidden = false;
  process.stdout.write('\n');
  return answer;
};

async function main() {
  const team = await prisma.user.findMany({
    where: { role: { not: UserRole.CLIENT } },
    select: { id: true, fullName: true, email: true, role: true },
    orderBy: { createdAt: 'asc' },
  });
  team.forEach((u, i) => console.log(`${i + 1}. ${u.fullName} · ${u.email} · ${u.role}`));

  const choice = (await rl.question('¿Qué cuenta cambias? (número, o N para crear una de administración) ')).trim();
  const isNew = choice.toUpperCase() === 'N';
  const user = isNew ? undefined : team[Number(choice) - 1];
  if (!isNew && !user) throw new Error('Ese número no está en la lista.');

  const fullName = isNew ? (await rl.question('Nombre completo: ')).trim() : '';
  if (isNew && !fullName) throw new Error('Falta el nombre.');

  const email =
    (await rl.question(user ? `Correo nuevo (Enter deja ${user.email}): ` : 'Correo: ')).trim() || user?.email || '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('El correo no es válido.');

  const password = await askHidden('Contraseña nueva (mínimo 12 caracteres): ');
  if (password.length < 12 || Buffer.byteLength(password) > 72) throw new Error('Usa entre 12 y 72 caracteres.');
  if ((await askHidden('Repítela: ')) !== password) throw new Error('Las contraseñas no coinciden.');

  const passwordHash = await bcrypt.hash(password, 12);
  const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (taken && taken.id !== user?.id) throw new Error('Ese correo ya lo usa otra persona.');

  if (!user) {
    await prisma.user.create({ data: { fullName, email, passwordHash, role: UserRole.ADMIN } });
    console.log('Listo. Ya puede entrar.');
    return;
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { email, passwordHash } }),
    prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  console.log('Listo. Sus sesiones abiertas se cerraron.');
}

main()
  .catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => {
    rl.close();
    await prisma.$disconnect();
  });
