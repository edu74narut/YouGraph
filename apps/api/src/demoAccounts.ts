import { scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Persona } from '@yougraph/contracts';

const derive = promisify(scrypt);
// These public demonstration identities grant exactly the roles on the quick-access buttons.
const accounts = [
  {
    email: 'mariana.alves@yougraph.example',
    role: 'colaborador',
    salt: 'yougraph.demo.mariana.alves',
    hash: '98c0e981630acbd712cf442691e81d0f5cae76a9844a3cf77fcad70d2c1a9137',
  },
  {
    email: 'lucas.lima@yougraph.example',
    role: 'lideranca',
    salt: 'yougraph.demo.lucas.lima',
    hash: 'b4fbac213891f71ac99fc16e1a1bf7d5da9342cc6b9597d14d6a946092011459',
  },
  {
    email: 'mariana.lima@yougraph.example',
    role: 'rh',
    salt: 'yougraph.demo.mariana.lima',
    hash: 'cc830ce559fc409d62b0f0c7bac852c3be4be9ba1593cce6a23147b08c46b5c6',
  },
] as const;

export async function verifyDemoAccount(email: string, password: string): Promise<Persona | null> {
  const account = accounts.find((a) => a.email === email.trim().toLowerCase());
  const candidate = account ?? accounts[0];
  const computed = (await derive(password, candidate.salt, 32)) as Buffer;
  return timingSafeEqual(computed, Buffer.from(candidate.hash, 'hex')) && account
    ? account.role
    : null;
}
