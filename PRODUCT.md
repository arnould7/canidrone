# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Travellers who own a leisure drone (often a DJI Mini) and are about to pack it for a trip abroad. They want to know, in a minute and on a phone, whether they may bring it and fly it, and what to do before they leave. Secondary: pilots who have been there and share how customs and police went; the site's single administrator.

## Product Purpose
CanIDrone says for each of 235 countries and territories whether a visitor may fly, then gives the list of things to do for that drone, that weight and that country of residence, in the order of the trip. Success: the visitor leaves with the paperwork done, or leaves the drone at home knowing why.

## Positioning
The answer depends on the visitor's own drone and country of residence, not only on the country visited. Each page follows the trip (before leaving, packing, airport, arrival, each flight) and prints a sheet for customs in the local language.

## Operating Context
Used at home when booking, at the airport, and abroad with poor or no network (pages already opened stay readable offline). Often printed. Rules are re-checked regularly by an automated agent (agent/AGENT.md) that proposes changes the owner accepts.

## Capabilities and Constraints
- Static site made by `build.py`, served by GitHub Pages; accounts, messages and moderation on Supabase; everything also runs in a demo mode without a database.
- Seven languages: English (default), French, Spanish, German, Italian, Portuguese (Portugal and Brazil). French uses "tu".
- A rule is never invented: it comes from an official page opened that day, or it is marked as not confirmed.
- Premium exists in the code but is off.

## Brand Commitments
Name: CanIDrone. Voice: plain words, short sentences, no jargon without an explanation. Independent guide, not a government site.

## Evidence on Hand
`data/countries.json` (rules, sources, date of the last check per country), `data/customs_sheet.json` (sheets in the local languages), `data/guide_detail.json` (official forms, screen by screen), `data/airlines.json`. No testimonials, user numbers or press: do not write any.

## Product Principles
1. The answer first, in words anyone understands; the details after.
2. When a rule is unclear or unconfirmed, say it as loudly as a ban.
3. Everything a visitor needs works without an account.
4. The page must still be useful on paper and without network.

## Accessibility & Inclusion
WCAG 2.2 AA. The four statuses are never told by colour alone (hatching for bans, always a label). Works with the keyboard, with a screen reader, with reduced motion, in light and dark.
