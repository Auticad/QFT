import random
from math import gcd, sin, pi


def ordine_bruteforce(a, N):
    """Il passo che Shor affida al computer quantistico (qui: ricerca esaustiva)."""
    r, x = 1, a % N
    while x != 1:
        x = (x * a) % N
        r += 1
    return r


def fattorizza(N, ordine=ordine_bruteforce):
    """N dispari, composto, non potenza di un primo. Restituisce (p, q)."""
    while True:
        a = random.randrange(2, N)
        g = gcd(a, N)
        if g > 1:                       # colpo di fortuna: fattore gia' trovato
            return g, N // g
        r = ordine(a, N)                # <-- parte quantistica
        if r % 2:                       # r dispari: riprova
            continue
        x = pow(a, r // 2, N)
        if x == N - 1:                  # x = -1 (mod N): riprova
            continue
        p = gcd(x - 1, N)
        return p, N // p


def convergenti(num, den):
    """Convergenti di num/den: algoritmo di Euclide + ricorrenza."""
    h0, h1, k0, k1 = 0, 1, 1, 0
    while den:
        q = num // den
        num, den = den, num - q * den
        h0, h1 = h1, q * h1 + h0
        k0, k1 = k1, q * k1 + k0
        yield h1, k1


def r_da_misura(y, Q, a, N, max_mult=6):
    """Dalla misura y al periodo r: frazioni continue + prova dei multipli."""
    if y == 0:
        return None
    cand = None
    for h, k in convergenti(y, Q):
        if 0 < k < N:
            cand = k                    # ultimo denominatore < N
    if cand is None:
        return None
    for m in range(1, max_mult + 1):
        if pow(a, m * cand, N) == 1:
            return m * cand
    return None


def distribuzione_ideale(N, a, Q):
    """P(y) in forma chiusa (sezione 4.7): non simula il circuito."""
    r = ordine_bruteforce(a, N)
    M = [-(-(Q - x0) // r) for x0 in range(r)]      # ceil((Q - x0) / r)
    P = []
    for y in range(Q):
        yr = (y * r) % Q
        if yr == 0:
            tot = sum(m * m for m in M)
        else:
            t = yr / Q
            tot = sum((sin(pi * m * t) / sin(pi * t)) ** 2 for m in M)
        P.append(tot / Q ** 2)
    return P


def shor_simulato(N, a):
    """Un run completo con la parte quantistica sostituita dal campionamento."""
    Q = 1
    while Q < N * N:
        Q *= 2
    P = distribuzione_ideale(N, a, Q)
    y = random.choices(range(Q), weights=P)[0]      # "misura" del primo registro
    r = r_da_misura(y, Q, a, N)
    if r is None or r % 2:
        return y, r, None
    x = pow(a, r // 2, N)
    p = gcd(x - 1, N)
    if p in (1, N):                                 # radice banale: run fallito
        return y, r, None
    return y, r, (p, N // p)


if __name__ == "__main__":
    print(fattorizza(15), fattorizza(21), fattorizza(35))
    print(shor_simulato(21, 2))
