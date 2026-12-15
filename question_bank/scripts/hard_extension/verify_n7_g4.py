from fractions import Fraction as F
import json, math
from lib import BANK, META
import n7, g4
from question_bank.models import Question
from question_bank.checking import check_answer
from question_bank.content_lint import lint_question

def isq(n):
    r = math.isqrt(n); assert r*r == n, n; return r

ind = {}
# n7-l4-017: gradient 4/3 through (2,3),(k,11)
k = 2 + F(8)/F(4,3); yC = 3 + F(4,3)*(0-2)
t = [t for t in range(-20,20) if F(t-3)== F(4,3)*(t-2)][0]
ind["n7-l4-017"] = [k, yC, t]
# taps
b = 1/(F(1,4)-F(1,6)); tC = 1/(F(1,4)-F(1,10)); fill = 900*F(2,4); hours = 2 + (900-fill)/(F(900,10))
ind["n7-l5-006"] = [b, tC*60, hours]
# Ann/Ben
kk = [k for k in range(1,200) if F(5*k-24, 3*k+24) == F(7,9)][0]
ind["n7-l4-018"] = [5*kk, 8*kk//2 - (5*kk-24)]
# sticks 8,13,18
f = lambda n: 5*n+3
assert [f(1),f(2),f(3)] == [8,13,18]
n = [n for n in range(1,100) if f(n)==128][0]
y = [y for y in range(0,12) if f(4)*(11-y)+f(6)*y==293][0]
ind["n7-l5-007"] = ["5*n+3", n, y]
# hence equation
x = [F(p,q) for q in range(1,13) for p in range(-50,50) if F(3*F(p,q)+1,4)-F(F(p,q)-2,3)==F(F(p,q)+5,6)][0]
ind["n7-l4-701"] = [x, x/2]
# cyclist
v = [v for v in range(1,100) if F(36,v)==F(45,v+3)][0]
ind["n7-l4-702"] = [v, F(72, F(36,v)+F(36,18))]
# tickets
a = [a for a in range(1,500) if 20*a+8*(a+50)==2500][0]
new = F(17)*F(6,5)*a + 8*(a+50)
ind["n7-l4-703"] = [a, (new-2500)/2500*100]
# round trip
d = [d for d in range(1,1000) if F(d,40)-F(d,60)==F(50,60)][0]
avg = F(2*d)/(F(d,60)+F(d,40)); ret = F(d)/(F(2*d,45)-F(d,60))
ind["n7-l5-704"] = [d, avg, ret]
# beads
k = [k for k in range(1,200) if F(3*k+24)/(F(9,10)*5*k)==F(5,6)][0]
red, blue = 3*k+24, F(9,10)*5*k
nn = [n for n in range(0,red) if F(red-n)/(red-n+blue)==F(2,5)][0]
add = [m for m in range(0,500) if F(red)/(red+blue+m)==F(2,5)][0]
ind["n7-l5-705"] = [5*k, nn, add]
# lines
px = [x for x in range(-20,20) if 2*x+1==10-x][0]
kk = [k for k in range(-20,7) if (10-k)-F(k-1,2)==6][0]
ind["n7-l5-706"] = [px, F(1,2)*9*px, kk]
# map
diag = isq(6*6+8*8)*50000/100000
ind["g4-l4-517"] = [diag, 3*4, F((3+4)-diag)/10*60]
# concrete
AB = F(isq(625-49),10); vol = F(1,2)*AB*F(7,10)*F(3,2); cement = vol*2400/6
ind["g4-l5-506"] = [AB, vol, math.ceil(cement/40)]
# ramps
h = 15*F(3,5); hor1 = isq(225-81); hor2 = h/F(9,40)
ind["g4-l4-518"] = [h, hor2-hor1, isq(int(hor2**2+h**2))]
# tower
H = 40*F(3,4); FB = H/F(3,2)
ind["g4-l5-507"] = [H, 40-FB, isq(int(1600+H*H))/F(2), 40+H]
# coords
ab = isq(64+36); kx = 5 + isq(ab*ab-36)
ind["g4-l4-751"] = [ab, kx, F(1,2)*(kx+3)*6]
# cuboid
ind["g4-l4-752"] = [isq(144+81), isq(400+225), isq(min((12+9)**2+400,(20+9)**2+144,(20+12)**2+81))]
# circles: R=9, r=4
R, r = 9, 4; gap = isq((R+r)**2-(R-r)**2); W = R+gap+r
ind["g4-l5-753"] = [R+r, W, (18-r)-r-2*r, f"{18*W}-{R*R+2*r*r}\\pi"]
# altitude
AC = isq(225+400); BD = F(15*20, AC); AD = isq(int(225-BD*BD)); DC = AC-AD
ind["g4-l5-754"] = [BD, AD, f"{AD//math.gcd(AD,DC)}:{DC//math.gcd(AD,DC)}", F(15*DC, AC)]
# paths
assert 20**2+21**2 == 29**2
ind["g4-l4-755"] = [F(1,2)*20*21, isq(400+225), F(1,2)*(21-15)*20]
# trapezium
CE, EB = 12, 25-16; BC = isq(CE*CE+EB*EB)
ind["g4-l5-756"] = [BC, F(CE,BC), F(CE,16), isq(256+144), F(F(1,2)*25*12)/(F(1,2)*(25+16)*12)]

bad = 0
for q in n7.Q + g4.Q:
    model = Question.model_validate(q)
    findings = lint_question(model)
    if findings: print("LINT", q["stable_key"], findings); bad += 1
    wrong = META[q["stable_key"]]["wrong_answers"]
    for p, expected in zip(model.parts, ind[q["stable_key"]], strict=True):
        r = p.response
        canon = getattr(r, "canonical_answer", None) or r.canonical_expression
        ok = check_answer(r, canon)["correct"]
        mine = check_answer(r, str(expected))["correct"]
        wr = check_answer(r, wrong[p.label])["correct"]
        if not ok or not mine or wr:
            bad += 1; print("FAIL", q["stable_key"], p.label, canon, expected, ok, mine, wr)
print("questions", len(n7.Q + g4.Q), "problems", bad)
