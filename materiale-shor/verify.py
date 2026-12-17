from math import gcd, sqrt, pi, sin, cos, atan2
from fractions import Fraction
import cmath

def order(a,N):
    r=1; x=a%N
    while x!=1:
        x=(x*a)%N; r+=1
    return r

print("== N=15 orders")
good=0; tot=0
for a in range(1,15):
    if gcd(a,15)!=1: continue
    r=order(a,15); tot+=1
    ok = (r%2==0) and pow(a,r//2,15)!=14
    good+=ok
    print(a,r,"even" if r%2==0 else "odd", pow(a,r//2,15) if r%2==0 else "-", ok)
print("good",good,"/",tot)
print("7^x mod 15:",[pow(7,x,15) for x in range(0,10)])
print("gcd(3,15),gcd(5,15)", gcd(pow(7,2,15)-1,15), gcd(pow(7,2,15)+1,15))

print("== N=21 orders")
for a in range(2,21):
    if gcd(a,21)!=1: print(a,"gcd",gcd(a,21)); continue
    r=order(a,21)
    ev = r%2==0
    x = pow(a,r//2,21) if ev else None
    print(a,r,x, (gcd(x-1,21),gcd(x+1,21)) if ev else "-")
print("2^x mod 21:",[pow(2,x,21) for x in range(0,14)])

print("== N=35 a=3")
r=order(3,35); print(r,[pow(3,x,35) for x in range(0,13)], pow(3,r//2,35), gcd(pow(3,r//2,35)-1,35), gcd(pow(3,r//2,35)+1,35))

# QFT distribution exact
def dist(N,a,Q):
    r=order(a,N)
    P=[0.0]*Q
    for x0 in range(r):
        M=len(range(x0,Q,r))
        for y in range(Q):
            amp=sum(cmath.exp(2j*pi*y*(x0+r*j)/Q) for j in range(M))/ (Q**0.5 * M**0.5)
            P[y]+= (M/Q)*abs(amp)**2
    return P,r
P,r=dist(15,7,256)
print("N=15 Q=256 r=",r,"sum",sum(P), [(y,round(p,4)) for y,p in enumerate(P) if p>1e-9])
P,r=dist(21,2,512)
top=sorted(range(512),key=lambda y:-P[y])[:12]
print("N=21 Q=512 r=",r,"sum",sum(P))
print([(y,round(P[y],4)) for y in sorted(top)])
# prob mass within 1/(2Q) of k/r with gcd(k,r)=1
def cf(num,den):
    a=[]
    while den:
        q=num//den; a.append(q); num,den=den,num-q*den
    return a
def convergents(a):
    h0,h1=0,1; k0,k1=1,0
    out=[]
    for q in a:
        h0,h1=h1,q*h1+h0
        k0,k1=k1,q*k1+k0
        out.append((h1,k1))
    return out
for y in [85,171,256,341,427,86,170,428]:
    a=cf(y,512); print(y,"/512",a,convergents(a))
# prob that r=6 recovered directly: y such that the convergent with denom <21 satisfies 2^den=1
def recover(y,Q,N,a):
    for h,k in convergents(cf(y,Q)):
        if 0<k<N and pow(a,k,N)==1: return k
    return None
succ=sum(P[y] for y in range(512) if recover(y,512,21,2)==6)
print("P(direct r=6) N=21:",succ)
# 15 case
succ15=sum(P2 for y,P2 in enumerate(dist(15,7,256)[0]) if recover(y,256,15,7)==4)
print("P(direct r=4) N=15:",succ15)
for y in [64,128,192,0]:
    print(y, cf(y,256), convergents(cf(y,256)) if y else None)
# phi
from math import gcd
phi=lambda n: sum(1 for k in range(1,n+1) if gcd(k,n)==1)
print("phi15",phi(15),"phi21",phi(21),"phi35",phi(35), "phi6",phi(6),"phi4",phi(4))
# fast exp example 7^13 mod 15? choose 7^11 mod 15
print(pow(7,11,15), pow(3,100,7), order(3,7), order(2,11))
# exercise: 252,105
def euclid(a,b):
    s=[]
    while b:
        s.append((a,b,a//b,a%b)); a,b=b,a%b
    return a,s
print(euclid(252,105)); print(euclid(91,35)); print(euclid(1071,462))
print(euclid(15,7))
# Legendre check: Q>=N^2
print(256>=225,512>=441)
# N=15 a=2: powers
print([pow(2,x,15) for x in range(8)],[pow(4,x,15) for x in range(4)])
# discrete 7^x mod 15 for x=0..15 
print([pow(7,x,15) for x in range(16)])
# state after measuring 4: x values
print([x for x in range(256) if pow(7,x,15)==4][:5], len([x for x in range(256) if pow(7,x,15)==4]))
