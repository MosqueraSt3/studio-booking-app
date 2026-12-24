-- CreateEnum
CREATE TYPE "ContactType" AS ENUM ('REMINDER', 'PERMISSION', 'OFFER');

-- CreateTable
CREATE TABLE "client_contacts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "type" "ContactType" NOT NULL,
    "sent_by_id" UUID NOT NULL,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_templates" (
    "type" "ContactType" NOT NULL,
    "body" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "message_templates_pkey" PRIMARY KEY ("type")
);

-- CreateIndex
CREATE INDEX "client_contacts_client_id_sent_at_idx" ON "client_contacts"("client_id", "sent_at");

-- AddForeignKey
ALTER TABLE "client_contacts" ADD CONSTRAINT "client_contacts_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_contacts" ADD CONSTRAINT "client_contacts_sent_by_id_fkey" FOREIGN KEY ("sent_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Starting texts; the studio edits them in Clientes › Actividad
INSERT INTO "message_templates" ("type", "body", "updated_at") VALUES
  ('REMINDER', 'Hola {nombre}, te escribimos de Natalia Vásquez Studio. Ya es momento del retoque de tu {servicio}. ¿Te agendamos? Respóndenos y buscamos el horario que te sirva.', CURRENT_TIMESTAMP),
  ('PERMISSION', 'Hola {nombre}, te escribimos de Natalia Vásquez Studio. ¿Te gustaría recibir por WhatsApp recordatorios de tus retoques, novedades y promociones del estudio? Responde SÍ para aceptar. Si no respondes, no te volveremos a preguntar.', CURRENT_TIMESTAMP),
  ('OFFER', 'Hola {nombre}, te escribimos de Natalia Vásquez Studio. [Escribe aquí la promoción del mes.] ¿Te agendamos? Si prefieres no recibir estos mensajes, responde NO.', CURRENT_TIMESTAMP);
