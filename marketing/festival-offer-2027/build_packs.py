"""Generate team-specific festival packs from index.html (the overview pack).

Run: python3 build_packs.py
Each pack reuses index.html's styles, hero illustration, offer, timeline, FAQ and
footer, and swaps in its own headline, phone screen, sections and extra FAQs.
"""
import html
import re
from pathlib import Path

HERE = Path(__file__).parent
BASE = (HERE / "index.html").read_text(encoding="utf-8")

PACKS = [
    {
        "file": "finance.html",
        "title": "LivePro for festival finance",
        "search": "A marketing brochure for festival finance teams showing how LivePro records every trader sale, keeps budgets and supplier costs in one place, and speeds up settlement, with a founding-partner offer of the first year licence-free on a three-year agreement.",
        "h1": "Every pound on site, recorded. Every settlement, ready.",
        "intro": "LivePro gives your finance team one live record of trader takings, budgets, supplier costs and crew spend, from pre‑production to final settlement. No more waiting on trader declarations or reconciling spreadsheets.",
        "phone": ("Live takings", "All traders · Sat", ["Bars  £96,540", "Food court  £48,210", "Merch  £12,380", "Market  £7,960"], "Settlement · Pitch 14", "Ready to approve"),
        "sections": [
            ("save", "Where finance saves time and money", "The cost of running a festival hides in late declarations, duplicate invoices and hours spent reconciling. LivePro puts it all in one record.", [
                ("Settle in days, not weeks", "Every trader sale is already recorded, so settlement figures are ready when trading closes."),
                ("No declarations to chase", "Takings come from the transactions themselves, not from forms traders fill in after the event."),
                ("Budget against actual, live", "Budgets sit beside the event, area and supplier they belong to, so overspend shows up early."),
                ("Catch costly invoice mistakes", "Quotes and invoices are held against each supplier and event, making duplicates and overbilling easy to spot."),
                ("Crew costs under control", "Rostered shifts show where crew spend is going before the invoices arrive."),
                ("Fewer systems to reconcile", "One workspace replaces the spreadsheets and tools your team stitches together today."),
            ]),
            ("earn", "Where finance finds more revenue", "With every trader sale on site running through LivePro, the revenue you are owed is visible and provable.", [
                ("Commission on every sale", "If you take a share of trader takings, you collect it on every recorded sale. No under‑declared tills."),
                ("Pitch fees on real takings", "Price next year's pitches on what each one actually turned over."),
                ("Cash position during the event", "See takings build by trader, area and day while the festival is running."),
                ("Audit‑ready from day one", "A complete transaction record supports settlements, disputes and your accountants."),
                ("Sign partners with figures", "Give drinks, food and brand partners real numbers when you negotiate next year's deals."),
                ("Forecast from evidence", "Plan next year's budget from this year's recorded data, not estimates."),
            ]),
        ],
        "faq": [
            ("How is the 2% calculated?", "The festival pays LivePro 2% of net trader sales recorded in the app, in every year of the agreement including year one. Your agreement defines exactly what counts as net."),
            ("Can our accountants get the data?", "Yes. You can export your trading, budget and supplier records at any time."),
            ("Who can see financial figures?", "Role‑based access means only the people you choose see takings, budgets and invoices."),
        ],
    },
    {
        "file": "traders.html",
        "title": "LivePro for traders and concessions",
        "search": "A marketing brochure for festival trader and concessions teams showing how LivePro records every trader sale live, speeds up settlements and helps price and place pitches, with a founding-partner offer of the first year licence-free on a three-year agreement.",
        "h1": "Every trader, every pitch, every sale, in one place.",
        "intro": "LivePro gives your traders team live takings for every stall, settlement figures the moment trading closes, and the evidence to price and place pitches for next year.",
        "phone": ("Trader takings", "Live · Sat 18:40", ["Pitch 9 · Bar  £8,115", "Pitch 4 · Pizza  £3,420", "Pitch 12 · Merch  £1,960", "Pitch 15 · Coffee  £1,240"], "Alert · Pitch 15", "Sales slower than Friday"),
        "sections": [
            ("save", "Less admin for your traders team", "Concessions teams spend the weeks after a festival chasing declarations and settling arguments. LivePro removes most of that work.", [
                ("No declarations to chase", "Every sale runs through LivePro, so takings are recorded as they happen."),
                ("Settlements ready at close", "Figures for every trader are ready when trading ends, not weeks later."),
                ("Disputes settled with facts", "A full transaction record answers questions about takings and commission straight away."),
                ("Every trader in one list", "Trader details and pitches sit in one place your whole team can see."),
                ("Messages that reach traders", "Site changes and show‑day notices go straight to the traders they affect."),
                ("Next year starts here", "This year's traders, pitches and results carry over, so rebooking is quicker."),
            ]),
            ("earn", "More revenue from every pitch", "Live takings show you where your site sells, and where it doesn't, while there's still time to act.", [
                ("Commission on every sale", "If you take a share of trader takings, you collect it on every recorded sale. No under‑declared tills."),
                ("Price pitches on evidence", "Know what each pitch and area really turns over and set fees to match."),
                ("Best traders in the best spots", "Place and add traders where takings show the demand is."),
                ("Fix it on the day", "Spot a stall selling out or an area going quiet while you can still do something about it."),
                ("Find the gaps in your offer", "See which areas are missing the food, drink or merch people want to buy."),
                ("Rebook your best traders first", "Use real results to offer next year's prime pitches early."),
            ]),
        ],
        "faq": [
            ("Do traders pay LivePro anything?", "No. LivePro charges traders nothing. The festival pays LivePro 2% of net trader sales under its agreement."),
            ("What about sales taken outside LivePro?", "Your trader agreements set the rules. LivePro gives you the record to enforce them."),
            ("Will you help us bring traders on board?", "Yes. Getting your traders set up before the event is part of onboarding."),
        ],
    },
    {
        "file": "build.html",
        "title": "LivePro for build and technical",
        "search": "A marketing brochure for festival site, build and technical teams showing how LivePro holds pre-production timelines, suppliers, kit, contractor calls and the run of show for every stage in one live plan, with a founding-partner offer of the first year licence-free on a three-year agreement.",
        "h1": "Build week, show days and load‑out, on one plan.",
        "intro": "LivePro gives your site and technical teams one live plan: pre‑production timelines, suppliers and kit, contractor and crew calls, and the run of show for every stage.",
        "phone": ("Build schedule", "Main Stage · Tue", ["07:00  Deck delivery", "09:00  Roof lift", "13:00  PA fly", "16:00  Lighting focus"], "Supplier · Change", "Crane slot moved to 08:30"),
        "sections": [
            ("save", "Plan the build properly", "Build goes wrong in the gaps between suppliers, contractors and spreadsheets. LivePro keeps the whole plan in one place, from the first site visit.", [
                ("Pre‑production timelines", "Every workstream has dates, deadlines and an owner, long before anyone is on site."),
                ("Suppliers and kit by date", "Deliveries, hires and contractors sit against the event and the days they're booked for."),
                ("A plan for every stage", "Each stage and area keeps its own schedule, notes and tasks."),
                ("Tasks with owners", "Everyone knows what they're responsible for and when it's due."),
                ("Contractor and crew calls", "Calls and changes go straight to the people on them."),
                ("Next year starts from this one", "Reuse this year's build plan, suppliers and notes instead of starting again."),
            ]),
            ("earn", "Run the show without the radio chaos", "On show days, one change to the schedule reaches everyone it affects.", [
                ("Run of show for every stage", "Doors, performances, changeovers and curfews in one live schedule."),
                ("Changeover alerts", "Stage crews get told before a changeover, not after it should have started."),
                ("Curfews kept", "Curfew alerts reach the right people in time, cutting the risk of breaches and penalties."),
                ("Change it once", "Move a set time and every affected team sees it on their phone."),
                ("Urgent calls stand out", "Alert levels separate the critical from the routine."),
                ("Fewer idle crew hours", "Crew are called when they're needed, not hours early just in case."),
            ]),
        ],
        "faq": [
            ("Can contractors see the plan?", "Give contractors and crew access to the parts their role needs, and nothing else."),
            ("Can we keep notes and specs per stage?", "Yes. Every stage and area has its own notes, tasks and schedule."),
            ("Does it handle load‑out as well as build?", "Yes. Plan load‑out with the same timelines, suppliers and calls as the build."),
        ],
    },
    {
        "file": "crew.html",
        "title": "LivePro for crew and staffing",
        "search": "A marketing brochure for festival operations and staffing teams showing how LivePro handles staffing requests, rosters, shifts and show-day alerts so crew see their own calls, with a founding-partner offer of the first year licence-free on a three-year agreement.",
        "h1": "The right crew, in the right place, on every shift.",
        "intro": "LivePro gives your staffing team one place for requests, rosters and shifts, and gives every crew member their own calls and alerts on their phone.",
        "phone": ("My shifts", "Sat · Gate team", ["08:00  Briefing, Gate A", "09:00  Gate A", "15:00  Break", "Sun 10:00  Gate C"], "Roster · Change", "Gate C needs 2 more"),
        "sections": [
            ("save", "Where staffing saves money", "Crew is one of a festival's biggest costs, and most of the waste comes from guesswork. LivePro replaces the guesswork with a live roster.", [
                ("Crew sized to the day", "See rostered against needed for every shift, so you stop booking extra crew just in case."),
                ("No more rota spreadsheets", "Requests, approvals, rosters and shifts live in one place."),
                ("Fewer missed shifts", "Shift details and changes go straight to each person's phone."),
                ("Requests approved in one place", "Teams ask for crew, you approve, and the request is tracked to the roster."),
                ("Crew costs finance can see", "Rostered hours show where staffing spend is going before invoices arrive."),
                ("Reuse next year's roster", "Start next season from this year's roles, teams and shifts."),
            ]),
            ("earn", "Show days your crew can follow", "Everyone sees their own calls, so your team leads stop answering the same questions all day.", [
                ("My shifts, on my phone", "Every crew member sees where and when they're needed."),
                ("Changes reach people instantly", "Move a shift and the people on it are told straight away."),
                ("Cover gaps fast", "See which posts are short and fill them before doors."),
                ("Briefings that land", "Send notices to a team, an area or everyone on shift."),
                ("Urgent calls stand out", "Alert levels separate the critical from the routine."),
                ("Everyone sees what their role allows", "Crew see their own shifts; managers see the whole roster."),
            ]),
        ],
        "faq": [
            ("Do crew need training?", "Very little. Crew only see their own shifts and alerts. We train your managers as part of onboarding."),
            ("Can we roster volunteers too?", "Yes. Add anyone to the roster with the role they need."),
            ("Can we bring our existing crew list?", "Yes. We import your existing crew lists during onboarding."),
        ],
    },
]


def esc(s):
    return html.escape(s, quote=True)


def gains(items):
    return "".join(f"      <div><h3>{esc(t)}</h3><p>{esc(p)}</p></div>\n" for t, p in items)


def section(i, sid, h2, intro, items):
    cls = "band day" if i % 2 else "band"
    return (f'<section id="{sid}" class="{cls}">\n  <div class="wrap">\n    <h2>{esc(h2)}</h2>\n'
            f'    <p>{esc(intro)}</p>\n    <div class="gains">\n{gains(items)}    </div>\n  </div>\n</section>\n\n')


def phone(title, sub, rows, alert_t, alert_x):
    fills = ["#ffe7a0", "#ffd8cf", "#efe3ea", "#e8402a"]
    white = ' fill="#fff"'
    r = "".join(
        f'            <rect x="16" y="{64 + 32 * k}" width="118" height="26" rx="6" fill="{fills[k]}"/>'
        f'<text x="22" y="{81 + 32 * k}"{white if k == 3 else ""}>{esc(t)}</text>\n'
        for k, t in enumerate(rows))
    return f'''<!-- phone -->
        <g transform="translate(470 196) rotate(6)">
          <rect x="0" y="0" width="150" height="250" rx="20" fill="#120610"/>
          <rect x="8" y="10" width="134" height="230" rx="14" fill="#fff8f1"/>
          <text x="20" y="38" font-family="Archivo Black, sans-serif" font-size="13" fill="#22101b">{esc(title)}</text>
          <text x="20" y="54" font-family="Archivo, sans-serif" font-size="9" fill="#5b4552">{esc(sub)}</text>
          <g font-family="Archivo, sans-serif" font-size="9.5" fill="#22101b">
{r}          </g>
          <rect x="16" y="196" width="118" height="32" rx="8" fill="#2a0f22"/>
          <text x="24" y="210" font-family="Archivo, sans-serif" font-size="8.5" fill="#ffd23f">{esc(alert_t)}</text>
          <text x="24" y="222" font-family="Archivo, sans-serif" font-size="8.5" fill="#fbeee6">{esc(alert_x)}</text>
        </g>
      </g>'''


def one(src, a, b, new):
    i = src.index(a)
    j = src.index(b, i)
    return src[:i] + new + src[j:]


def build(p):
    s = BASE
    s = re.sub(r"<title>.*?</title>", f"<title>{esc(p['title'])}</title>", s, count=1)
    s = re.sub(r'<meta name="claude:search" content="[^"]*">', f'<meta name="claude:search" content="{esc(p["search"])}">', s, count=1)
    s = re.sub(r"<h1>.*?</h1>", f"<h1>{esc(p['h1'])}</h1>", s, count=1, flags=re.S)
    s = one(s, "<p>LivePro runs your festival", "</p>", f"<p>{esc(p['intro'])}")
    s = one(s, "<!-- phone with run of show -->", "</svg>", phone(*p["phone"]) + "\n    ")
    labels = ["Plan", "On the day"] if p["file"] in ("build.html", "crew.html") else ["Save", "Earn"]
    nav = "".join(f'<a href="#{sec[0]}">{lbl}</a>' for sec, lbl in zip(p["sections"], labels))
    s = one(s, '<a href="#save">', '<a href="#offer">', nav)
    body = "".join(section(i, *sec) for i, sec in enumerate(p["sections"]))
    s = one(s, '<section id="save"', '<section id="offer"', body)
    s = s.replace('aria-label="Illustration of a festival main stage at dusk with the LivePro run of show on a phone"',
                  f'aria-label="Illustration of a festival main stage at dusk with the LivePro {esc(p["phone"][0].lower())} screen on a phone"')
    faq = "".join(f"\n    <details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>" for q, a in p["faq"])
    s = s.replace("<h2>Questions festivals ask</h2>", "<h2>Questions festivals ask</h2>" + faq, 1)
    (HERE / p["file"]).write_text(s, encoding="utf-8")
    print("wrote", p["file"])


if __name__ == "__main__":
    for p in PACKS:
        build(p)
