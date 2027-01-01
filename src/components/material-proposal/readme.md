# material-proposal



<!-- Auto Generated Below -->


## Overview

What an assistant wants to do, for the user to approve or decline. It runs
nothing itself: your application does, and then sets `status`. Everything in
the properties is shown as text, never as HTML.

## Properties

| Property             | Attribute       | Description                                                                                                                        | Type                                                                                          | Default      |
| -------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------ |
| `approveLabel`       | `approve-label` |                                                                                                                                    | `string`                                                                                      | `''`         |
| `declineLabel`       | `decline-label` |                                                                                                                                    | `string`                                                                                      | `''`         |
| `icon`               | `icon`          |                                                                                                                                    | `string \| undefined`                                                                         | `undefined`  |
| `label` _(required)_ | `label`         | The action as a question: "Send for review?"                                                                                       | `string`                                                                                      | `undefined`  |
| `origin`             | `origin`        | Who proposes it.                                                                                                                   | `string \| undefined`                                                                         | `undefined`  |
| `parameters`         | --              |                                                                                                                                    | `ProposalParameter[]`                                                                         | `[]`         |
| `proposalId`         | `proposal-id`   | Comes with the events.                                                                                                             | `string \| undefined`                                                                         | `undefined`  |
| `retryable`          | `retryable`     | Offer to run a failed action again. Only if it is safe to do it twice.                                                             | `boolean`                                                                                     | `false`      |
| `status`             | `status`        | `proposed` has no buttons yet, `awaiting` asks. An approved action is `running` until you know that it is `completed` or `failed`. | `"awaiting" \| "completed" \| "declined" \| "expired" \| "failed" \| "proposed" \| "running"` | `'awaiting'` |
| `statusText`         | `status-text`   | How it went, instead of the usual words for the status.                                                                            | `string`                                                                                      | `''`         |


## Events

| Event                     | Description | Type                                         |
| ------------------------- | ----------- | -------------------------------------------- |
| `materialProposalApprove` |             | `CustomEvent<{ id?: string \| undefined; }>` |
| `materialProposalDecline` |             | `CustomEvent<{ id?: string \| undefined; }>` |


## Slots

| Slot        | Description                                                                      |
| ----------- | -------------------------------------------------------------------------------- |
|             | More about the action: what it changes, or a form with what is missing.          |
| `"actions"` | A link or a button before Decline and Approve, to review the record for example. |


## Dependencies

### Depends on

- [material-button](../material-button)
- [material-circular-progress](../material-circular-progress)

### Graph
```mermaid
graph TD;
  material-proposal --> material-button
  material-proposal --> material-circular-progress
  style material-proposal fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
