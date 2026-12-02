# Rabot Energy

Dynamic electricity prices and Rabot Charge from Rabot Energy: the price of your contract, quarter-hour by quarter-hour, in Gladys. The integration uses the Rabot **cloud** (internet required) and is meant for Rabot Energy customers in **Germany**.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Rabot Energy** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in:

- **Contract number** and **Access token**: those of your Rabot Energy account (the token is the one the official Rabot Home Assistant integration uses, see its [README](https://github.com/rabotcharge/ha-rabot-energy)). The token is stored as a secret and never logged.
- **Cheap / expensive price threshold** (ct/kWh, gross): the levels that fire the scene triggers.
- **Refresh interval**: how often Rabot is called (5 minutes minimum, 30 by default). The current price follows the quarter-hours without extra calls.

Use **Test the connection** to check the token and the contract, then save. Go to the discovery screen and add the **Rabot <contract number>** device.

## Usage

The device has four read-only sensors, in EUR/kWh (gross): **current price**, **next price**, **lowest upcoming price** and **highest upcoming price**. The current and next prices keep a history, so you can chart them.

## Scenes and dashboards

**Triggers**

- **Cheap price started**: the price just fell to the cheap threshold or below.
- **Expensive price started**: the price just rose to the expensive threshold or above.

They fire once per change of level (not at every poll, and not at startup). Variables: `price` (ct/kWh) and `ends_at` (end of the quarter-hour, UTC).

**Actions**

- **Refresh the prices**: fetches the latest preview now. Outputs: `current_price`, `lowest_price`, `highest_price` (ct/kWh).
- **Find the cheapest time window**: for a duration in hours (for example to charge a car), finds the cheapest continuous period. Outputs: `found`, `starts_at`, `ends_at` (UTC), `starts_in_minutes`, `average_price` (ct/kWh).

**Widget**: **Rabot prices** shows the live current price, the next, lowest and highest upcoming prices (times in UTC) and a refresh button.

## Limits

Rabot publishes a preview of the coming prices; how far it reaches is up to Rabot. The integration does not control the Rabot Charge hardware: it reads prices.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-rabot-energy/issues).
