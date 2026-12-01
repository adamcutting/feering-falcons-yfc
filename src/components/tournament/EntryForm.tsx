"use client";

import { useState, type FormEvent } from "react";
import { TOURNAMENT } from "@/lib/constants";

const TEAM_TYPES = ["Boys", "Mixed", "Girls"] as const;

// Shared by the heading row and every age-group row so the columns line up.
const ROW_GRID =
  "grid grid-cols-[1fr_repeat(3,3.5rem)] items-center gap-x-2 sm:grid-cols-[1fr_repeat(3,4.5rem)]";

// "Under 8" -> "U8", for compact Sheet column names.
const short = (ageGroup: string) => ageGroup.replace("Under ", "U");

// One number box per age group and team type.
const SLOTS = TOURNAMENT.ageGroups.flatMap((ag) =>
  TEAM_TYPES.map((t) => ({ key: `${ag}|${t}`, ageGroup: ag, type: t })),
);

export function EntryForm() {
  const [teams, setTeams] = useState<Record<string, string>>(
    Object.fromEntries(SLOTS.map((slot) => [slot.key, ""])),
  );
  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");

  const count = (key: string) => Math.max(0, parseInt(teams[key]) || 0);
  const totalTeams = SLOTS.reduce((sum, slot) => sum + count(slot.key), 0);
  const totalFee = totalTeams * TOURNAMENT.entryFee;

  function updateTeams(key: string, value: string) {
    setTeams((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (totalTeams === 0) return;

    setStatus("submitting");
    const form = e.currentTarget;
    const data = new FormData(form);

    // e.g. "Under 8: 2 boys, 1 mixed, 1 girls", so the organiser can see at
    // a glance what kind of team each entry is.
    const entries = TOURNAMENT.ageGroups
      .map((ag) => {
        const parts = TEAM_TYPES.filter((t) => count(`${ag}|${t}`) > 0).map(
          (t) => `${count(`${ag}|${t}`)} ${t.toLowerCase()}`,
        );
        return parts.length > 0 ? `${ag}: ${parts.join(", ")}` : null;
      })
      .filter(Boolean)
      .join("\n");
    data.append("age_group_entries", entries);
    data.append("total_teams", String(totalTeams));
    data.append("total_fee", `£${totalFee}`);

    // Copy to the private entries Sheet, if one is set up. Fire-and-forget:
    // the entry counts once Web3Forms has it, so a Sheet hiccup must never
    // show the person an error or stop the email reaching the organiser.
    // no-cors + a urlencoded body is the only way to post to Apps Script from
    // a browser without a CORS preflight it can't answer.
    if (TOURNAMENT.entriesSheetUrl && !data.get("botcheck")) {
      const pairs: [string, string | number][] = [
        ["Club", String(data.get("club_name") ?? "")],
        ["FA affiliated", String(data.get("fa_affiliated") ?? "")],
        ["Contact", String(data.get("contact_name") ?? "")],
        ["Phone", String(data.get("contact_phone") ?? "")],
        ["Email", String(data.get("contact_email") ?? "")],
        // e.g. "Teams: U8 Mixed". The Apps Script takes at most 40 pairs;
        // this sends 34 with the current age groups. Adding more than two
        // age groups means raising that cap in the script too.
        ...SLOTS.map((slot): [string, number] => [
          `Teams: ${short(slot.ageGroup)} ${slot.type}`,
          count(slot.key),
        ]),
        ["Total teams", totalTeams],
        ["Total fee (£)", totalFee],
      ];
      fetch(TOURNAMENT.entriesSheetUrl, {
        method: "POST",
        mode: "no-cors",
        keepalive: true,
        body: new URLSearchParams({ entry: JSON.stringify(pairs) }),
      }).catch(() => {});
    }

    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        body: data,
      });

      if (res.ok) {
        setStatus("success");
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="space-y-6">
        <div
          role="status"
          className="border-l-4 border-green-600 bg-green-50 p-6"
        >
          <p className="font-heading text-xl text-green-800">ENTRY SUBMITTED</p>
          <p className="mt-2 text-sm text-green-700">
            You&apos;ll receive a confirmation email shortly. Please arrange
            payment to confirm your place.
          </p>
        </div>

        <div className="border-l-4 border-falcon-charcoal bg-falcon-charcoal/5 p-5">
          <p className="font-heading text-lg text-falcon-charcoal">
            PAYMENT REMINDER
          </p>
          <div className="mt-2 space-y-1 text-sm text-falcon-charcoal/80">
            <p>
              Bank transfer: {TOURNAMENT.payment.sortCode} /{" "}
              {TOURNAMENT.payment.accountNumber}
            </p>
            <p>Reference: {TOURNAMENT.payment.reference}</p>
            <p>
              Or cheque payable to &ldquo;{TOURNAMENT.payment.chequePayable}
              &rdquo;
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <input
        type="hidden"
        name="access_key"
        value="4a19a4b4-1fa9-4631-a090-a1ad4db1f82a"
      />
      <input
        type="hidden"
        name="subject"
        value="Tournament Entry Form Submission"
      />
      <input
        type="hidden"
        name="from_name"
        value="Feering Falcons Tournament Entry"
      />
      <input type="checkbox" name="botcheck" className="hidden" />

      <div>
        <label
          htmlFor="club_name"
          className="block text-sm font-medium text-falcon-charcoal"
        >
          Club Name <span className="text-falcon-red">*</span>
        </label>
        <input
          type="text"
          id="club_name"
          name="club_name"
          required
          className="mt-1 block w-full border border-falcon-border bg-white px-4 py-3 text-falcon-charcoal focus:border-falcon-red"
        />
      </div>

      <div>
        <p className="block text-sm font-medium text-falcon-charcoal">
          FA Affiliated? <span className="text-falcon-red">*</span>
        </p>
        <div className="mt-2 flex gap-6">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="fa_affiliated"
              value="Yes"
              required
              className="h-4 w-4 accent-falcon-red"
            />
            <span>Yes</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="fa_affiliated"
              value="No"
              className="h-4 w-4 accent-falcon-red"
            />
            <span>No</span>
          </label>
        </div>
      </div>

      <div>
        <label
          htmlFor="contact_name"
          className="block text-sm font-medium text-falcon-charcoal"
        >
          Your Name <span className="text-falcon-red">*</span>
        </label>
        <input
          type="text"
          id="contact_name"
          name="contact_name"
          required
          className="mt-1 block w-full border border-falcon-border bg-white px-4 py-3 text-falcon-charcoal focus:border-falcon-red"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact_phone"
            className="block text-sm font-medium text-falcon-charcoal"
          >
            Mobile Number <span className="text-falcon-red">*</span>
          </label>
          <input
            type="tel"
            id="contact_phone"
            name="contact_phone"
            required
            className="mt-1 block w-full border border-falcon-border bg-white px-4 py-3 text-falcon-charcoal focus:border-falcon-red"
          />
        </div>
        <div>
          <label
            htmlFor="contact_email"
            className="block text-sm font-medium text-falcon-charcoal"
          >
            Email <span className="text-falcon-red">*</span>
          </label>
          <input
            type="email"
            id="contact_email"
            name="contact_email"
            required
            pattern="[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}"
            title="Please enter a valid email address (e.g. name@example.com)"
            className="mt-1 block w-full border border-falcon-border bg-white px-4 py-3 text-falcon-charcoal focus:border-falcon-red"
          />
        </div>
      </div>

      {/* Teams per age group, split by who is in the team */}
      <fieldset>
        <legend className="text-sm font-medium text-falcon-charcoal">
          Number of teams per age group
        </legend>
        <p className="mt-1 text-sm text-falcon-charcoal/70">
          Tell us whether each team is all boys, mixed or all girls. All-girls
          Under 8 teams play in a girls-only competition; in every other age
          group, all teams play in one competition.
        </p>
        <div className="mt-3">
          <div className={ROW_GRID}>
            <span />
            {TEAM_TYPES.map((t) => (
              <span
                key={t}
                aria-hidden="true"
                className="pb-1 text-center text-xs font-medium uppercase tracking-wide text-falcon-charcoal/70"
              >
                {t}
              </span>
            ))}
          </div>
          {TOURNAMENT.ageGroups.map((ag) => {
            const maxSquad = (
              TOURNAMENT.squadSizes.small.groups as readonly string[]
            ).includes(ag)
              ? TOURNAMENT.squadSizes.small.max
              : TOURNAMENT.squadSizes.large.max;
            return (
              <div
                key={ag}
                className={`${ROW_GRID} border-b border-falcon-border py-2`}
              >
                <div>
                  <span className="font-medium text-falcon-charcoal">{ag}</span>
                  <span className="block text-xs text-falcon-charcoal/70">
                    max {maxSquad} players
                  </span>
                </div>
                {TEAM_TYPES.map((t) => (
                  <input
                    key={t}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={10}
                    value={teams[`${ag}|${t}`]}
                    onChange={(e) => updateTeams(`${ag}|${t}`, e.target.value)}
                    aria-label={`${ag}: number of ${t.toLowerCase()} teams`}
                    className="w-full border border-falcon-border bg-white px-1 py-2 text-center text-falcon-charcoal focus:border-falcon-red"
                  />
                ))}
              </div>
            );
          })}
        </div>
      </fieldset>

      {/* Total */}
      <div className="border-l-4 border-falcon-red bg-falcon-red/5 px-5 py-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-falcon-charcoal/60">Total teams</p>
            <p className="font-heading text-2xl text-falcon-charcoal">
              {totalTeams}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-falcon-charcoal/60">Total entry fee</p>
            <p className="font-heading text-3xl text-falcon-red">£{totalFee}</p>
          </div>
        </div>
      </div>

      {status === "error" && (
        <p role="alert" className="text-sm text-red-600">
          Sorry, that didn&apos;t go through. Check your connection and try
          again, or email{" "}
          <a href={`mailto:${TOURNAMENT.contact.email}`} className="underline">
            {TOURNAMENT.contact.email}
          </a>{" "}
          directly.
        </p>
      )}

      <button
        type="submit"
        disabled={status === "submitting" || totalTeams === 0}
        className="w-full bg-falcon-red px-6 py-3 font-heading text-lg tracking-wider text-white transition-colors hover:bg-falcon-red-dark disabled:opacity-50"
      >
        {status === "submitting" ? "SUBMITTING..." : "SUBMIT ENTRY"}
      </button>
    </form>
  );
}
