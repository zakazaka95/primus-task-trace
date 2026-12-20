# Task Trace

[Open Task Trace](https://zakazaka95.github.io/primus-task-trace/) · [Read the one-page brief](./Task-Trace-Builder.pdf) · [Tests](./test.mjs)

Transaction success tells you that a transaction ran. To see whether a Primus task had a result, look at the task state and its populated reports. Task Trace reads both the event block and an observation block.

## Replay a real Base task

| Event | Block | Time in UTC on Dec 20, 2026 | State | Reports |
| --- | ---: | --- | --- | ---: |
| [Submission](https://basescan.org/tx/0xa122a3465f4fd22a1ad1c425269e5b7aab5c3c37bd73889d977429042aeeabc8) | 73,016,377 | 19:07:31 | Pending | 0/1 |
| [Result](https://basescan.org/tx/0x0c499f1683a3863667050c7331905a123d39dcaab258776f2d185ba69aa8d87e) | 73,016,439 | 19:07:43 | Success | 1/1 |

The two events share one task ID. Their block timestamps are 12 seconds apart. This single example does not estimate typical latency. Use **Replay sample** at any time to restore these two fixed blocks.

## Inspect another task

Select Base or Base Sepolia and paste the public transaction hash of a submission or report. Choose **Trace live**. For a batch, pick an event from the selector. The app reads the end of the event block and then pins the latest observed block for both task and timeout reads. The latest observation can be much later than completion.

- The Task contract allocates an empty result slot per assigned attestor. Counting array length would have shown 1/1 before this example had a report. [trace.mjs](./trace.mjs) counts unique assigned reporters for the matching task ID. Empty slots do not count.
- Expiration is shown separately from the recorded contract state. The contract uses a strict comparison after the timeout. A late open task is still open until its state changes. See the [Task source](https://github.com/primus-labs/network-contracts/blob/5fa225b1b959378424d19c9608a302183e1f5e66/src/Task.sol).
- The browser contacts only the selected public Base RPC on a live lookup. It reads the chain ID, receipt, blocks and contract views. The RPC provider can observe the lookup. No wallet or transaction signature is requested. The exported trace includes public transaction and task identifiers, block times and counts. It excludes result payloads, accounts and templates.
- Public RPCs may rate limit requests or lack historical state. Missing state is reported as unavailable. A successful state alone does not establish the underlying application condition.

## Reproduction

Run `node sync.mjs --check` to compare both network addresses and the four required ABI entries against the installed [Primus Network SDK 0.1.13](https://www.npmjs.com/package/@primuslabs/network-js-sdk/v/0.1.13). Run `node sample.mjs --check` online to locate both events and compare the historical reads with [sample.json](./sample.json). Omit the flags to regenerate those files.

## Local setup

Use Node.js 22.12 or newer. The committed `index.html` opens directly in a modern browser. To rebuild from the saved inputs, run the following commands.

```sh
npm ci --ignore-scripts
npm test
npm run build
```

Independent community project by [zakazaka95](https://github.com/zakazaka95).
