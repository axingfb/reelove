import { countries } from "./Countries";
import { demoAccounts, type Credential, type Provider } from "./demo";

export type Method = "Phone number" | Provider;
export type Login = { method: Method; key: string; masked?: string; linkedAt?: number };
export type Identities = Record<string, Login[]>;

// Mock provider identities are independent of the ShortDrama nickname.
const alternatives: Record<Provider, string> = { Google: "Ari Santos", Facebook: "Lia Cruz", Apple: "Noah Reyes" };
export function providerName(provider: Provider, alternate: boolean) {
  return alternate ? alternatives[provider] :
    Object.values(demoAccounts).find(account => account.provider === provider)?.profile.name;
}

function phoneLogin(phone: string, key: string): Login {
  const dial = countries.find(country => phone.startsWith(country.dial))?.dial ?? "";
  return { method: "Phone number", key, masked: dial + " •••• " + phone.slice(-4) };
}

// Include preconfigured accounts that haven't logged in yet. An absent method
// after initialization is intentionally unlinked, even for a seeded identity.
export function initialIdentities(members: string[]): Identities {
  const links: Identities = {};
  for (const [id, { phone, provider }] of Object.entries(demoAccounts)) {
    links[id] = [phoneLogin(phone, "phone-" + id)];
    if (provider) links[id].push({ method: provider, key: provider });
  }
  // Recover pre-existing non-demo phone accounts without storing the raw number.
  for (const id of members) {
    if (id.startsWith("local-")) links[id] = [{ method: "Phone number", key: id, masked: "•••• ••••" }];
  }
  return links;
}

export async function accountKey(credential: Credential): Promise<Login> {
  if ("provider" in credential) {
    const { provider, alternate } = credential;
    return { method: provider, key: alternate ? provider + "-other" : provider };
  }
  const { phone } = credential;
  const sample = Object.entries(demoAccounts).find(([, account]) => account.phone === phone);
  if (sample) return phoneLogin(phone, "phone-" + sample[0]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(phone));
  const key = "local-" + Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
  return phoneLogin(phone, key);
}

export function loginOwner(links: Identities, login: Login) {
  return Object.keys(links).find(id => links[id].some(item => item.key === login.key));
}
