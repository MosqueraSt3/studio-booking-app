import { expect, test, type Page } from '@playwright/test';

const SERVICE = 'Classic Refill'; // 60 minutes, $65.000 in the seed
const PRICE = '65000';
const ADMIN = 'admin@lashesstudio.com';
const OWNER = 'Natalia Vasquez';

const SCREENS = [
  '/agenda', '/calendar', '/bookings', '/bookings/new', '/clients', '/clients/activity', '/services',
  '/staff', '/availability', '/stats', '/finances', '/finances/annual', '/finances/balance', '/my-income', '/audit',
];

/** Errors the person would not necessarily see: exceptions in the page, failures of the server,
 *  and anything asked for without permission. */
const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 500 || r.status() === 403) errors.push(`${r.status()} ${r.url()}`);
  });
  return errors;
};

/** What sticks out of the screen, except inside an area that scrolls on its own. */
const overflowing = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    return [...document.querySelectorAll('body *')]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        if (box.width === 0 || box.height === 0 || box.right <= width + 1) return false;
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const hides = /auto|scroll|hidden/.test(getComputedStyle(p).overflowX);
          if (hides && p.tagName !== 'MAIN' && p.getBoundingClientRect().right <= width + 1) return false;
        }
        return true;
      })
      .slice(0, 3)
      .map((el) => `${el.tagName} "${(el.textContent ?? '').trim().slice(0, 40)}"`);
  });

/** Opens a screen as if typing its address. The API allows 60 sessions restored per minute: past that, wait as told. */
const open = async (page: Page, path: string) => {
  const restored = page.waitForResponse((r) => r.url().endsWith('/auth/refresh') && r.request().method() === 'POST');
  await page.goto(path);
  const response = await restored;
  if (response.status() !== 429) return;
  await new Promise((done) => setTimeout(done, (Number(response.headers()['retry-after']) || 60) * 1000 + 1000));
  await page.goto(path);
};

const signIn = async (page: Page, email: string) => {
  await page.goto('/login');
  await page.getByLabel('Correo').fill(email);
  await page.locator('input[type=password]').fill(process.env.E2E_PASSWORD ?? '');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page).toHaveURL(/\/agenda$/);
};

const registerClient = async (page: Page, name: string, email: string) => {
  await open(page, '/clients');
  await page.getByRole('button', { name: '+ Nuevo cliente' }).click();
  await page.getByPlaceholder('María García').fill(name);
  await page.getByPlaceholder('maria@ejemplo.com').fill(email);
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('link', { name })).toBeVisible();
};

const openEvening = async (page: Page, day: string) => {
  await page.getByRole('button', { name: '+ Agregar horarios' }).click();
  const form = page.locator('form');
  await form.locator('input[type=date]').nth(0).fill(day);
  await form.locator('input[type=date]').nth(1).fill(day);
  await form.locator('input[type=time]').nth(0).fill('19:00');
  await form.locator('input[type=time]').nth(1).fill('20:00');
  await form.getByRole('button', { name: 'Crear horarios' }).click();
  await expect(page.getByText('19:00–20:00')).toBeVisible();
};

/** Books SERVICE at 7 p. m. with `staff`, and checks that the week shows it. */
const book = async (page: Page, client: string, day: string, staff: string) => {
  await open(page, '/bookings/new');
  await page.getByPlaceholder(/Buscar cliente/).fill(client);
  await page.getByRole('button', { name: client }).click();
  await page.getByRole('button', { name: SERVICE }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: staff }).click();
  await page.locator('input[type=date]').fill(day);
  await page.getByRole('button', { name: '19:00' }).click();
  const next = page.getByRole('button', { name: 'Continuar' });
  if (await next.isVisible()) await next.click();
  await page.getByRole('button', { name: 'Crear cita' }).click();
  await expect(page).toHaveURL(/\/agenda$/);
  await open(page, '/calendar');
  await expect(page.locator('main button:visible').filter({ hasText: client })).toBeVisible();
  await open(page, '/agenda');
};

const visitAll = async (page: Page, screens: string[]) => {
  for (const screen of screens) {
    await test.step(`${screen} loads and fits`, async () => {
      await open(page, screen);
      await page.waitForLoadState('networkidle');
      await expect(page).toHaveURL(screen);
      await expect(page.locator('h1').first()).toBeVisible();
      await expect(page.getByRole('button', { name: 'Intentar de nuevo' })).toHaveCount(0);
      expect(await overflowing(page), `sticks out of ${screen}`).toEqual([]);
    });
  }
};

test('a 7 p. m. booking, from the agenda to the income of its own day', async ({ page }, info) => {
  const day = info.project.metadata.day as string;
  const dayOfMonth = Number(day.slice(8));
  const client = `Prueba ${info.project.name}`;
  const errors = watchErrors(page);
  page.on('dialog', (d) => void d.accept());
  // The browser believes it is 10 a. m. in Bogotá on the day of the test
  await page.clock.setFixedTime(new Date(`${day}T10:00:00-05:00`));

  await test.step('sign in', () => signIn(page, ADMIN));
  await test.step('register a client', () => registerClient(page, client, `${info.project.name}@example.com`));
  await test.step('open the evening', async () => {
    await open(page, '/availability');
    await page.getByRole('button', { name: OWNER }).click();
    await openEvening(page, day);
  });
  await test.step('book at 7 p. m.', () => book(page, client, day, OWNER));

  await test.step('complete it', async () => {
    await expect(page.getByText('1 cita confirmada')).toBeVisible();
    await expect(page.getByText(client)).toBeVisible();
    await expect(page.getByText(/^0?7:00\sp/)).toBeVisible();
    await page.getByRole('button', { name: 'Completada' }).click();
    await expect(page.getByText('No hay citas confirmadas para este día')).toBeVisible();
  });

  await test.step('she answers the survey and authorises promotions', async () => {
    await open(page, '/bookings');
    const made = page.waitForResponse((r) => r.url().endsWith('/survey') && r.request().method() === 'POST');
    await page.locator('main button:visible').filter({ hasText: 'Encuesta' }).first().click();
    const { url } = (await (await made).json()) as { url: string };

    await page.goto(url);
    const promotions = page.getByRole('checkbox', { name: /promociones/ });
    await expect(promotions).not.toBeChecked();
    expect(await overflowing(page)).toEqual([]);
    await page.getByRole('radio', { name: '5 de 5: Excelente' }).click();
    await page.getByRole('checkbox', { name: /Ley 1581/ }).check();
    await promotions.check();
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.getByText('¡Gracias por tu opinión!')).toBeVisible();

    await open(page, '/clients');
    await page.getByRole('link', { name: client }).click();
    await expect(page.getByText(/Autorizó el .*Encuesta de satisfacción/)).toBeVisible();
  });

  await test.step('its income is on its own day, and stays there once saved', async () => {
    await open(page, '/finances');
    const incomes = page.locator('table').first().locator('tbody tr');
    const row = incomes.filter({ has: page.getByRole('cell', { name: new RegExp(`^\\S+ ${dayOfMonth}$`) }) });
    await page.getByRole('button', { name: 'Cargar desde citas' }).click();
    await expect(row.locator('input').first()).toHaveValue(PRICE);
    await expect(incomes.filter({ hasText: '$' })).toHaveCount(1);

    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByRole('button', { name: /Guardar cambios|Guardando/ })).toHaveCount(0);
    await page.reload();
    await expect(row.locator('input').first()).toHaveValue(PRICE);
  });

  await visitAll(page, SCREENS);

  expect(errors).toEqual([]);
});

test('a professional works on her own, without reaching what is for the administrator', async ({ page, browser }, info) => {
  const day = info.project.metadata.day as string;
  const name = `Profesional ${info.project.name}`;
  const client = `Clienta de ${info.project.name}`;
  const email = `profesional-${info.project.name}@example.com`;
  const now = new Date(`${day}T10:00:00-05:00`);

  await test.step('the administrator creates her account', async () => {
    const context = await browser.newContext(info.project.use);
    const admin = await context.newPage();
    admin.on('dialog', (d) => void d.accept());
    await admin.clock.setFixedTime(now);
    await signIn(admin, ADMIN);
    await open(admin, '/staff');
    await admin.getByRole('button', { name: '+ Nueva profesional' }).click();
    const form = admin.locator('form');
    await form.locator('input').nth(0).fill(name);
    await form.locator('input[type=email]').fill(email);
    await form.locator('input[type=password]').fill(process.env.E2E_PASSWORD ?? '');
    await form.getByRole('button', { name: 'Crear' }).click();
    const row = admin.getByRole('row').filter({ hasText: name });
    await row.getByRole('button', { name: '0 servicios' }).click();
    await admin.getByText(SERVICE).click();
    await admin.getByRole('button', { name: /Guardar/ }).click();
    await expect(row.getByRole('button', { name: '1 servicio' })).toBeVisible();
    await open(admin, '/availability');
    await admin.getByRole('button', { name }).click();
    await openEvening(admin, day);
    await context.close();
  });

  const errors = watchErrors(page);
  await page.clock.setFixedTime(now);
  await signIn(page, email);

  await test.step('her menu', async () => {
    if (info.project.name === 'celular') await page.getByRole('button', { name: 'Menú' }).click();
    const menu = page.locator('aside nav');
    await expect(menu.getByRole('link', { name: 'Mis ingresos' })).toBeVisible();
    await menu.getByRole('button', { name: 'Estudio' }).click(); // closed until one of its screens is open
    await expect(menu.getByRole('link', { name: 'Disponibilidad' })).toBeVisible();
    for (const hidden of ['/finances', '/staff', '/audit']) await expect(menu.locator(`a[href="${hidden}"]`)).toHaveCount(0);
  });

  await test.step('what is not hers sends her elsewhere', async () => {
    for (const [from, to] of [['/finances', '/my-income'], ['/finances/annual', '/my-income'], ['/staff', '/agenda'], ['/audit', '/agenda']]) {
      await open(page, from);
      await expect(page).toHaveURL(to);
    }
  });

  await test.step('she registers a client, books and completes the booking', async () => {
    await registerClient(page, client, `clienta-${info.project.name}@example.com`);
    await book(page, client, day, name);
    await page.locator('main').getByText(client).waitFor();
    await page.getByRole('button', { name: 'Completada' }).click();
    await expect(page.getByText('No hay citas confirmadas para este día')).toBeVisible();
  });

  await test.step('she sees no button she cannot use', async () => {
    const forbidden = page.getByRole('button', { name: /Exportar|Nueva sección|Nuevo servicio|Eliminar|Desactivar|Agregar horarios|×/ });
    for (const screen of ['/services', '/availability', '/stats', '/clients', '/clients/activity']) {
      await open(page, screen);
      await page.waitForLoadState('networkidle');
      await expect(forbidden, screen).toHaveCount(0);
    }
  });

  await visitAll(page, SCREENS.filter((s) => !['/finances', '/finances/annual', '/finances/balance', '/staff', '/audit'].includes(s)));

  expect(errors).toEqual([]);
});
