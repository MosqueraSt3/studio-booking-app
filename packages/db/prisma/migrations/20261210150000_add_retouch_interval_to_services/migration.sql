-- AlterTable: how many days after this service the client is due for a retouch (null: not tracked)
ALTER TABLE "services" ADD COLUMN "retouch_interval_days" INTEGER;
