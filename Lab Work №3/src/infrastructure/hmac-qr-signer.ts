import { createHmac } from "node:crypto";
import type { QrSigner } from "../domain/ports";

export class HmacQrSigner implements QrSigner {
  constructor(private readonly secret: string) {}

  sign(payload: string): string {
    return createHmac("sha256", this.secret).update(payload).digest("hex");
  }
}
