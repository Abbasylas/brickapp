import { Injectable } from '@nestjs/common';

export const PUSH = Symbol('PUSH');
export type PushMessage = { title: string; body: string; data?: Record<string, string> };
export interface PushAdapter { send(tokens: string[], msg: PushMessage): Promise<void> }

/** Default adapter: records in memory, sends nothing (and never logs message bodies). */
@Injectable()
export class LogPushAdapter implements PushAdapter {
  public sent: { tokens: string[]; msg: PushMessage }[] = [];
  async send(tokens: string[], msg: PushMessage) { this.sent.push({ tokens, msg }); }
}

/** Expo push service. DISABLED unless PUSH_ADAPTER=expo. */
@Injectable()
export class ExpoPushAdapter implements PushAdapter {
  async send(tokens: string[], msg: PushMessage) {
    if (!tokens.length) return;
    const r = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(tokens.map((to) => ({ to, ...msg }))) });
    if (!r.ok) throw new Error(`push failed: ${r.status}`);
  }
}
