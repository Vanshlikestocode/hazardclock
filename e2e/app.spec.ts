import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

// Every test fails on a console error, a page error, or a request to anyone but us.
test.beforeEach(async ({ page, baseURL }) => {
  const bad: string[] = [];
  page.on("console", (m) => m.type() === "error" && bad.push(m.text()));
  page.on("pageerror", (e) => bad.push(e.message));
  page.on("request", (r) => { if (!r.url().startsWith(baseURL!) && !/^(blob|data):/.test(r.url())) bad.push(`outside request: ${r.url()}`); });
  (page as Page & { bad: string[] }).bad = bad;
});
test.afterEach(async ({ page }) => expect((page as Page & { bad: string[] }).bad).toEqual([]));

const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "sideways scroll").toBeLessThanOrEqual(0);
const axe = async (page: Page) => {
  await page.waitForTimeout(900); // let entrance motion finish
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};
const stamp = (msAgo: number) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(Date.now() - msAgo).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};
const HOUR = 3_600_000;

async function addHome(page: Page, ref = "H1", address = "1 Test Street", tenure = "tenancy") {
  await page.goto("/app?space=mine&view=records");
  await page.getByLabel("Your name").fill("Alex");
  await page.getByLabel("Reference").fill(ref);
  await page.getByLabel("Address").fill(address);
  await page.getByLabel("Let as").selectOption(tenure);
  await page.getByRole("button", { name: "Add home" }).click();
  await expect(page.getByRole("heading", { name: /^Homes \([1-9]/ })).toBeVisible();
}
async function tell(page: Page, ref: string, text: string) {
  await page.getByLabel("Which home?").selectOption(ref);
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("What was reported?").fill(text);
  await page.getByRole("button", { name: "Next" }).click();
}
async function report(page: Page, text: string, msAgo = HOUR, ref = "H1") {
  await page.goto("/app?space=mine&view=new");
  await tell(page, ref, text);
  await page.getByLabel("When did you first know?").fill(stamp(msAgo));
  await page.getByLabel("Your name").fill("Alex");
  await page.getByRole("button", { name: "Save report" }).click();
  await expect(page.getByRole("heading", { name: "Your decision" })).toBeVisible();
}
async function decide(page: Page, level: string, name?: string) {
  await page.getByRole("radio", { name: new RegExp(`^${level}`) }).check();
  if (name) await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "Confirm decision" }).click();
}

for (const path of ["/", "/rules", "/method", "/app?space=demo", "/app?space=demo&case=D09", "/app?space=demo&case=D12", "/app?space=demo&case=D07", "/app?space=demo&case=D24", "/app?space=demo&case=D09&view=evidence", "/app?space=demo&view=new", "/app?space=mine", "/app?space=mine&view=records", "/app?space=demo&case=NOPE"]) {
  test(`accessible and fits: ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await axe(page);
    await fits(page);
    await page.setViewportSize({ width: 320, height: 640 });
    await fits(page);
    await page.setViewportSize({ width: 768, height: 1024 });
    await fits(page);
  });
}

test("home page: step into a flat, decide, and come back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Flat 7\b/ }).filter({ visible: true }).first().click();
  const flat = page.getByRole("dialog", { name: "Flat 7" });
  await expect(flat.getByText("0800 111 999")).toBeVisible();
  await flat.getByRole("button", { name: /^Emergency/ }).click();
  await expect(flat.getByText(/Investigate the emergency, by/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(flat).toHaveCount(0);
  await page.getByLabel("Move time forward").fill("240");
  await expect(page.getByText(/^If nobody acts by/)).toBeVisible();
});

test("home page: the story can be decided, and the price and questions work", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(500);
  await page.evaluate(() => { const w = document.querySelector<HTMLElement>(".court")!; scrollTo({ top: 0.49 * (w.offsetHeight - innerHeight), behavior: "instant" }); });
  const story = page.getByRole("region", { name: "One report, start to finish" });
  await story.getByRole("button", { name: "Significant" }).click();
  await expect(story.getByText(/calls it an emergency/)).toBeVisible();
  await page.getByLabel(/How many homes/).fill("900");
  await expect(page.getByText("£900 a year")).toBeAttached();
  await page.getByRole("button", { name: "Can it get the category wrong?" }).click();
  await expect(page.getByText(/a named person decides every case/)).toBeVisible();
  await axe(page);
});

test("demo in one click, no sign-up, and reset", async ({ page }) => {
  await page.goto("/");
  await page.locator("header").getByRole("link", { name: "Open the demo" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 need a decision, 2 overdue, 3 due soon.");
  await page.getByRole("link", { name: /Flat 7/ }).first().click();
  await decide(page, "Emergency", "Visitor");
  await expect(page.getByRole("heading", { name: /Investigate the emergency, by/ })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("heading", { name: "Your decision" })).toBeVisible();
  await expect(page.getByText("Struck out: Undone straight after")).toBeVisible();
  await page.getByRole("button", { name: "Reset the demo" }).click();
  await expect(page.getByText("Struck out:")).toHaveCount(0);
});

test("the board: look ahead, filter, find, and open a home from its window", async ({ page }) => {
  await page.goto("/app?space=demo");
  const h1 = page.getByRole("heading", { level: 1 });
  await page.getByLabel("Look ahead").fill("200");
  await expect(h1).toContainText("5 overdue");
  await page.getByRole("button", { name: "Back to now" }).click();
  await expect(h1).toContainText("2 overdue");
  await page.getByRole("button", { name: "2 Overdue" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Overdue (2)"]);
  await page.getByLabel("Find a case").fill("zzz");
  await page.getByRole("button", { name: "Show them all" }).click();
  await page.getByLabel("Find a case").fill("boiler");
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: /Flat 18, Fernley Court$/ }).click();
  await expect(h1).toHaveText("Flat 18, Fernley Court");
  await page.getByLabel("Look at another day").press("ArrowRight");
  await expect(page.getByText(/If nothing more is done by/)).toBeVisible();
});

test("a report goes to the home whose window was pressed, and nothing about it reaches the address bar", async ({ page }) => {
  await page.goto("/app?space=demo&view=new");
  await page.getByLabel("Which home?").selectOption("FC05");
  await page.getByRole("link", { name: "Board" }).click();
  await page.getByRole("link", { name: "Log a report" }).click();
  await expect(page.getByLabel("Which home?")).toHaveValue("");
  await page.getByRole("link", { name: "Board" }).click();
  await page.getByLabel("Look ahead").fill("200");
  await page.getByRole("link", { name: /Flat 22/ }).click();
  await page.getByRole("link", { name: "Back to the board" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("2 overdue");
  if (page.viewportSize()!.width < 1000) return; // an empty window has no label to press with a finger
  await page.waitForTimeout(3500);
  const box = (await page.locator("canvas").boundingBox())!;
  let label = "";
  scan: for (let y = 0.35; y < 0.75; y += 0.04) for (let x = 0.05; x < 0.8; x += 0.04) {
    await page.mouse.move(box.x + x * box.width, box.y + y * box.height);
    const tip = page.getByText(/, nothing reported$/);
    if (await tip.count()) { label = (await tip.first().innerText()).replace(", nothing reported", ""); await page.mouse.click(box.x + x * box.width, box.y + y * box.height); break scan; }
  }
  expect(label).toMatch(/^Flat \d+, Fernley Court$/);
  await expect(page.getByRole("heading", { name: "Log a report" })).toBeVisible();
  await expect(page.getByRole("main").getByText(label, { exact: true })).toBeVisible();
  expect(page.url()).not.toContain("FC");
});

test("a second Enter on the way can't save a report unread", async ({ page }) => {
  await addHome(page);
  await page.goto("/app?space=mine&view=new");
  await page.getByLabel("Which home?").selectOption("H1");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("What was reported?").fill("damp");
  await page.getByRole("button", { name: "Next" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("When did you first know?")).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByRole("button", { name: "Save report" })).toBeVisible();
});

test("the building can be hidden, and stays hidden", async ({ page }) => {
  await page.goto("/app?space=demo");
  await page.getByRole("button", { name: "Hide the building" }).click();
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Show the building" }).click();
  await expect(page.locator("canvas")).toHaveCount(1);
});

test("works without 3D", async ({ page }) => {
  await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, ...a: unknown[]) { return k.startsWith("webgl") ? null : (get as (...x: unknown[]) => unknown).call(this, k, ...a); } as never; });
  await page.goto("/app?space=demo");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 need a decision, 2 overdue, 3 due soon.");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.goto("/");
  await page.getByRole("button", { name: /Flat 7\b/ }).filter({ visible: true }).first().click();
  await expect(page.getByRole("dialog", { name: "Flat 7" })).toBeVisible();
  (page as Page & { bad: string[] }).bad.length = 0; // three.js logs that WebGL is missing
});

test("an emergency, start to finish", async ({ page }) => {
  await addHome(page);
  await report(page, "Bare wires hanging out of the wall, my toddler keeps reaching for them", 2 * HOUR);
  await expect(page.getByText("Suggested: emergency.")).toBeVisible();
  await expect(page.getByText("Every deadline")).toHaveCount(0); // no clock yet
  await decide(page, "Emergency");
  await expect(page.getByText(/^2[12]h \d+m left$/).first()).toBeVisible(); // from awareness, not from confirming
  await axe(page);

  await page.getByLabel("What happened?").selectOption("investigation");
  await page.getByRole("button", { name: "Add to the record" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Say who investigated" })).toBeVisible();
  await page.getByLabel("Who investigated?").fill("Bo, electrician");
  await page.getByLabel("Yes, in person").check();
  await page.getByLabel("An emergency hazard").check();
  await page.getByLabel("Work to make the home safe").check();
  await page.getByRole("button", { name: "Add to the record" }).click();
  await expect(page.getByRole("heading", { name: /Make the home safe, by/ })).toBeVisible();

  await page.getByLabel("What happened?").selectOption("safety-done");
  await page.getByRole("button", { name: "Add to the record" }).click();
  await expect(page.getByText("Every deadline")).toBeVisible();
  await expect(page.getByText("Met", { exact: true })).toHaveCount(3);

  await page.getByText("Strike out entry", { exact: false }).last().click();
  await page.getByLabel("What was wrong with it?").last().fill("Wrong flat");
  await page.getByRole("button", { name: "Strike out" }).last().click();
  await expect(page.getByText("Struck out: Wrong flat")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Make the home safe, by/ })).toBeVisible();

  await page.getByLabel("What happened?").selectOption("close");
  await expect(page.getByText("Closing doesn't end those duties")).toBeVisible();
  await page.getByLabel("Why can it be closed?").fill("Logged in error");
  await page.getByRole("button", { name: "Close case" }).click();
  await expect(page.getByRole("heading", { name: "This case is closed" })).toBeVisible();
  await page.getByLabel("Why reopen it?").fill("It was not an error");
  await page.getByRole("button", { name: "Reopen" }).click();
  await expect(page.getByRole("heading", { name: /Make the home safe, by/ })).toBeVisible();

  await page.getByRole("link", { name: "Evidence pack" }).click();
  await expect(page.getByText("none was broken")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeHidden();
  await fits(page);
});

test("going lower than suggested needs a reason, and no clock starts by itself", async ({ page }) => {
  await addHome(page);
  await report(page, "no heating and my baby is freezing");
  await decide(page, "Neither");
  await expect(page.getByRole("alert").filter({ hasText: "less urgent than suggested" })).toBeVisible();
  await page.getByLabel("Why?").fill("Duplicate of another case");
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await expect(page.getByText("No Awaab's Law clock.").first()).toBeVisible();
});

test("a licence sets no clock and says why", async ({ page }) => {
  await addHome(page, "L1", "Room 4, Test House", "licence");
  await report(page, "damp on the wall", HOUR, "L1");
  await page.getByRole("radio", { name: /^Emergency/ }).check();
  await expect(page.getByText("No clock would start.")).toBeVisible();
});

test("refuses the future, dates before the law, and missing answers", async ({ page }) => {
  await addHome(page);
  await page.goto("/app?space=mine&view=new");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Choose a home" })).toBeVisible();
  await expect(page.getByLabel("Which home?")).toBeFocused();
  await page.getByLabel("Which home?").selectOption("H1");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByLabel("What was reported?")).toBeFocused();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Write what was reported")).toBeVisible();
  await page.getByLabel("What was reported?").fill("I can smell gas");
  await expect(page.getByText("0800 111 999")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("When did you first know?").fill(stamp(-48 * HOUR));
  await page.getByRole("button", { name: "Save report" }).click();
  await expect(page.getByText("That's in the future")).toBeVisible();
  await page.getByLabel("When did you first know?").fill("2025-01-01T10:00");
  await page.getByRole("button", { name: "Save report" }).click();
  await expect(page.getByText("Awaab's Law began on 27 October 2025")).toBeVisible();
  await axe(page);
});

test("CSV in, backup out, erase, restore", async ({ page }) => {
  await page.goto("/app?space=mine&view=records");
  await page.getByLabel("Your name").fill("Alex");
  const csv = (name: string, text: string) => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
  await page.getByLabel("Choose a homes file").setInputFiles(csv("h.csv", "name\nx"));
  await expect(page.getByRole("alert").filter({ hasText: "ref, address" })).toBeVisible();
  await page.getByLabel("Choose a homes file").setInputFiles(csv("h.csv", "ref,address,tenure\nA1,1 High St,tenancy\nA2,2 High St,castle\n"));
  await expect(page.getByText("1 homes ready to add, 1 rows with a problem")).toBeVisible();
  await page.getByRole("button", { name: "Add 1 homes" }).click();
  await expect(page.getByRole("heading", { name: "Homes (1)" })).toBeVisible();
  await page.getByLabel("Choose a reports file").setInputFiles(csv("r.csv", `home_ref,aware,report\nA1,${stamp(5 * HOUR).replace("T", " ")},"Mould, and it's spreading"\nZZ,2026-12-01,x\n`));
  await page.getByRole("button", { name: "Add 1 reports" }).click();
  await page.getByRole("link", { name: "Board" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 needs a decision.");

  await page.getByRole("link", { name: "Homes and files" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download a backup" }).click()]);
  const file = readFileSync(await dl.path(), "utf8");
  await expect(page.getByText("aren't backed up")).toHaveCount(0);
  await page.getByText("Erase everything").first().click();
  await expect(page.getByRole("button", { name: "Erase everything" })).toBeDisabled();
  await page.getByLabel(/Type ERASE/).fill("ERASE");
  await page.getByRole("button", { name: "Erase everything" }).click();
  await expect(page.getByRole("heading", { name: "Homes (0)" })).toBeVisible();

  const json = (text: string) => ({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await page.getByLabel("Restore from a backup").setInputFiles(json(file.replace("spreading", "gone")));
  await expect(page.getByRole("alert").filter({ hasText: "altered" })).toBeVisible();
  await page.getByLabel("Restore from a backup").setInputFiles(json(file));
  await page.getByRole("button", { name: "Replace everything" }).click();
  await expect(page.getByRole("heading", { name: "Homes (1)" })).toBeVisible();
});

test("worst-case data neither breaks the page nor runs as code", async ({ page }) => {
  const nasty = `<img src=x onerror="document.title='pwned'">${"W".repeat(180)} 👩‍👩‍👧‍👦 بيت العائلة`;
  await addHome(page, "R".repeat(60), nasty.slice(0, 300));
  await report(page, `${nasty} ${"mould and asthma ".repeat(200)}`.slice(0, 4000), HOUR, "R".repeat(60));
  await fits(page);
  await decide(page, "Emergency");
  await expect(page.getByText("Every deadline")).toBeVisible();
  for (const url of [page.url(), `${page.url()}&view=evidence`, "/app?space=mine", "/app?space=mine&view=records", "/app?space=mine&view=new"]) {
    await page.goto(url);
    await expect(page.locator("h1")).toBeVisible();
    await fits(page);
  }
  expect(await page.title()).not.toContain("pwned");
});

test("500 cases stay usable", async ({ page }) => {
  await addHome(page);
  const rows = Array.from({ length: 500 }, (_, i) => `H1,${stamp((i + 1) * HOUR).replace("T", " ")},damp number ${i}`).join("\n");
  await page.goto("/app?space=mine&view=records");
  await page.getByLabel("Your name").fill("Alex");
  await page.getByLabel("Choose a reports file").setInputFiles({ name: "r.csv", mimeType: "text/csv", buffer: Buffer.from(`home_ref,aware,report\n${rows}`) });
  await page.getByRole("button", { name: "Add 500 reports" }).click();
  const t = Date.now();
  await page.getByRole("link", { name: "Board" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("500 need a decision", { timeout: 10_000 });
  expect(Date.now() - t).toBeLessThan(5000);
});

test("tampering with the stored history is announced", async ({ page }) => {
  await addHome(page);
  await page.evaluate(() => new Promise<void>((ok) => { const r = indexedDB.open("hazardclock-mine"); r.onsuccess = () => { const s = r.result.transaction("events", "readwrite").objectStore("events"); const g = s.get(1); g.onsuccess = () => { s.put({ ...g.result, by: "Someone else" }); s.transaction.oncomplete = () => { r.result.close(); ok(); }; }; }; }));
  await page.reload();
  await expect(page.getByText("The history was altered.")).toBeVisible();
});

test("a second tab sees changes straight away", async ({ page, context }) => {
  await addHome(page);
  const other = await context.newPage();
  await other.goto("/app?space=mine&view=records");
  await expect(other.getByRole("heading", { name: "Homes (1)" })).toBeVisible();
  await addHome(page, "H2", "2 Test Street");
  await expect(other.getByRole("heading", { name: "Homes (2)" })).toBeVisible();
});

test("says so when the browser blocks storage", async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, "indexedDB", { value: { open() { throw new Error("blocked"); } } }); });
  await page.goto("/app?space=demo");
  await expect(page.getByRole("heading", { name: "Your browser won't let Hazardclock save" })).toBeVisible();
});

test("keyboard only: skip link, then decide a case", async ({ page }) => {
  await page.goto("/app?space=demo&case=D15");
  await expect(page.getByRole("heading", { name: "Your decision" })).toBeVisible();
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
  const until = async (ok: () => Promise<boolean>) => { for (let i = 0; i < 60; i++) { await page.keyboard.press("Tab"); if (await ok()) return; } throw new Error("never reached"); };
  const focused = () => page.evaluate(() => { const e = document.activeElement as HTMLElement; return { text: e.textContent ?? "", id: e.id, type: (e as HTMLInputElement).type, outline: getComputedStyle(e).outlineStyle }; });
  await until(async () => (await focused()).type === "radio");
  await page.keyboard.press("Space");
  await until(async () => (await focused()).id === "decide-by");
  await page.keyboard.type("Keys");
  await until(async () => { const f = await focused(); return f.text === "Confirm decision" && f.outline !== "none"; });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: /Investigate the emergency, by/ })).toBeVisible();
});

for (const timezoneId of ["Asia/Kolkata", "America/Los_Angeles"]) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId });
    test("dates are UK dates wherever the device is", async ({ page }) => {
      await page.clock.setFixedTime("2027-07-01T22:30:00Z"); // 23:30 on 1 July in England
      await addHome(page);
      await page.goto("/app?space=mine&view=new");
      await tell(page, "H1", "Damp patch spreading");
      await expect(page.getByLabel("When did you first know?")).toHaveValue("2027-07-01T23:30");
      await page.getByRole("button", { name: "Save report" }).click();
      await expect(page.getByText("Investigate and make safe by Fri 2 Jul, 23:30")).toBeVisible();
      await expect(page.getByText("Investigate by the end of Thu 15 Jul")).toBeVisible();
    });
  });
}

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("nothing moves", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: /Flat 7\b/ }).filter({ visible: true }).first()).toBeVisible();
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
  });
});

test("unknown pages are handled", async ({ page }) => {
  const r = await page.goto("/nope");
  expect(r!.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "No one lives at this address" })).toBeVisible();
  (page as Page & { bad: string[] }).bad.length = 0; // the 404 itself is logged as an error
});

test("a wrong tenancy type can be corrected, and it's on the record", async ({ page }) => {
  await addHome(page, "L1", "Room 4, Test House", "licence");
  await report(page, "bare wires hanging out", HOUR, "L1");
  await decide(page, "Emergency");
  await expect(page.getByText("No Awaab's Law clock.").first()).toBeVisible();
  const url = page.url();
  await page.goto("/app?space=mine&view=records");
  await page.getByRole("button", { name: "Correct L1" }).click();
  await page.getByLabel("Let as").selectOption("tenancy");
  await page.getByRole("button", { name: "Save home" }).click();
  await expect(page.getByRole("heading", { name: "Add one home" })).toBeVisible();
  await fits(page);
  await page.goto(url);
  await expect(page.getByText(/^2[23]h \d+m left$/).first()).toBeVisible();
  await expect(page.getByText("Homes added or corrected")).toBeVisible();
});

test("an emergency found after a 'neither' decision starts a clock", async ({ page }) => {
  await addHome(page);
  await report(page, "mark on the wall");
  await page.getByRole("radio", { name: /^Neither/ }).check();
  await page.locator("#reason").fill("Looks cosmetic");
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByLabel("What happened?").selectOption("investigation");
  await page.getByLabel("Who investigated?").fill("Sam");
  await page.getByLabel("Yes, in person").check();
  await page.getByLabel("An emergency hazard").check();
  await page.getByRole("button", { name: "Add to the record" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "needs work to make the home safe" })).toBeVisible();
  await page.getByLabel("Work to make the home safe").check();
  await page.getByRole("button", { name: "Add to the record" }).click();
  await expect(page.getByText(/^23h \d+m left$/).first()).toBeVisible();
  await page.getByLabel("What happened?").selectOption("investigation");
  await expect(page.getByLabel("Who investigated?")).toHaveValue(""); // answers don't carry over
});
