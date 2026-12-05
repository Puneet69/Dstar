// In-memory session token holders (never stored in localStorage/sessionStorage)
let customerBearerToken: string | null = null;
let adminBearerToken: string | null = null;

export function setCustomerToken(token: string | null) {
  customerBearerToken = token;
}

export function setAdminToken(token: string | null) {
  adminBearerToken = token;
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit & { authScope?: 'customer' | 'admin' } = {}
): Promise<T> {
  const { authScope = 'customer', headers, ...rest } = options;
  const token = authScope === 'admin' ? adminBearerToken : customerBearerToken;

  const mergedHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'DSTAR-Web',
    ...(headers as Record<string, string>),
  };
  if (token) {
    mergedHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...rest,
    credentials: 'include',
    headers: mergedHeaders,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}
