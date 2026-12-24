<div align="center">

<img src="docs/brand/nexpulse-icon.svg" alt="NexPulse logo: a heartbeat line that draws an N and ends in a green live dot" width="88">

# NexPulse

### Know the moment your API stops answering.

Import your endpoints in one step, watch their health around the clock,<br>
and get an email when something goes down and again when it's back.

[![CI](https://github.com/DarkWizardCK-24/NexPulse/actions/workflows/ci.yml/badge.svg)](https://github.com/DarkWizardCK-24/NexPulse/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

<br>

[Features](#features) &nbsp;·&nbsp; [How it works](#how-it-works) &nbsp;·&nbsp; [Screens](#screens) &nbsp;·&nbsp; [Design](#design)

<br>

<img src="docs/screenshots/overview.png" alt="NexPulse overview: a headline saying how many endpoints are down, the 24-hour heartbeat strip, uptime and response figures, projects and open incidents" width="900">

</div>

<br>

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>Import, don't type</h4>
      Paste your API's address and NexPulse reads its API description. OpenAPI 3, Swagger 2 and Postman collections
      all work. Preview every endpoint, pick what to import and what to watch, then confirm.
    </td>
    <td width="50%" valign="top">
      <h4>Safe by default</h4>
      Only read-only <code>GET</code> and <code>HEAD</code> endpoints are ever checked, so monitoring never changes
      your data. Paths with parameters ask for a real example first: <code>/products/{id}</code> → <code>/products/1</code>.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h4>Health at a glance</h4>
      One sentence tells you whether everything is working. The heartbeat strip shows the last 24 hours: bar height
      is response time, colour is how many checks passed.
    </td>
    <td valign="top">
      <h4>Incidents</h4>
      An outage opens an incident with its cause and timeline. Acknowledge it so others know you're on it; it closes
      by itself when the endpoint recovers.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h4>Email alerts</h4>
      One email when an endpoint goes down, one when it recovers, optionally one when it gets slow. Hourly and daily
      limits mean a flapping API can't flood your inbox.
    </td>
    <td valign="top">
      <h4>Protected endpoints</h4>
      Store a bearer token, API key or basic login per project. It's encrypted on the server and never shown again.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h4>Stays in sync</h4>
      Re-import any time. New, changed and removed endpoints are shown side by side before anything changes.
    </td>
    <td valign="top">
      <h4>It watches itself</h4>
      A health page shows whether NexPulse's own API, background checks, databases and sign-in are working.
    </td>
  </tr>
</table>

## How it works

<table>
  <tr>
    <td width="33%" align="center" valign="top">
      <h3>1</h3>
      <b>Add a project</b><br>
      <sub>Point NexPulse at your API and import its endpoints.</sub>
    </td>
    <td width="33%" align="center" valign="top">
      <h3>2</h3>
      <b>Choose what to watch</b><br>
      <sub>Pick endpoints, check intervals and who gets alerted.</sub>
    </td>
    <td width="33%" align="center" valign="top">
      <h3>3</h3>
      <b>Get told when it matters</b><br>
      <sub>Real requests on a schedule, an incident and an email the moment something breaks.</sub>
    </td>
  </tr>
</table>

## Screens

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/endpoint-health.png" alt="One endpoint's health: status, uptime for 24 hours, 7 and 30 days, history strip, recent checks and check settings"></td>
    <td width="50%"><img src="docs/screenshots/incident.png" alt="An incident: how long it has been down, the cause, acknowledge and resolve, timeline and emails sent"></td>
  </tr>
  <tr>
    <td><b>Endpoint health</b><br><sub>Uptime over 24 hours, 7 and 30 days, every check, status changes and check settings.</sub></td>
    <td><b>Incident</b><br><sub>What broke, since when, why, and which alert emails went out.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/email-alerts.png" alt="Email alert settings: on or off, recovery and slow alerts, recipients, test email and the delivery log"></td>
    <td><img src="docs/screenshots/system-health.png" alt="NexPulse health: whether NexPulse itself, its databases, background checks and sign-in are working"></td>
  </tr>
  <tr>
    <td><b>Email alerts</b><br><sub>Who gets emailed and when, a test button, and a log of every email.</sub></td>
    <td><b>NexPulse health</b><br><sub>Plain answers: is it working, are the databases connected, what failed last.</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile.png" alt="The overview on a phone" width="260"><br>
  <sub>Works on a phone too.</sub>
</p>

## Design

> A screen you can leave open all day, that still makes a real outage impossible to miss.

- **Calm by default.** A dark petrol palette, softer than black, with green, amber and red toned down so real problems stand out.
- **Never colour alone.** Working, having problems and down each have their own shape, so the dashboard reads the same with any colour vision.
- **Plain words.** Sentence-case copy like *"5 of 8 endpoints are down."* and tabular figures that line up.
- **Accessible.** Visible keyboard focus everywhere, a heartbeat strip you can read with the arrow keys, and motion that respects reduced-motion settings.

## License

MIT. See [LICENSE](LICENSE).

Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Report security issues privately as described in [SECURITY.md](SECURITY.md).

<br>

<p align="center"><sub><b>NexPulse</b> · API health monitoring</sub></p>
