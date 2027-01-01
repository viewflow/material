# material-timeline-item



<!-- Auto Generated Below -->


## Overview

One event or step of a `material-timeline`.

## Properties

| Property             | Attribute       | Description                                                    | Type                                                               | Default       |
| -------------------- | --------------- | -------------------------------------------------------------- | ------------------------------------------------------------------ | ------------- |
| `actor`              | `actor`         | Who did it, or who has to.                                     | `string \| undefined`                                              | `undefined`   |
| `datetime`           | `datetime`      | When, in ISO 8601: `2027-01-15T10:30:00Z`, or a date alone.    | `string \| undefined`                                              | `undefined`   |
| `detailsLabel`       | `details-label` |                                                                | `string`                                                           | `''`          |
| `due`                | `due`           | Until when, in the same form.                                  | `string \| undefined`                                              | `undefined`   |
| `icon`               | `icon`          | Instead of the icon of the state.                              | `string \| undefined`                                              | `undefined`   |
| `label` _(required)_ | `label`         | What has happened: "Submitted for approval".                   | `string`                                                           | `undefined`   |
| `locale`             | `locale`        | BCP-47 tag; without it, the language of the page.              | `string`                                                           | `''`          |
| `planned`            | `planned`       | A step that has not been reached. It is no record of an event. | `boolean`                                                          | `false`       |
| `state`              | `state`         | `pending` waits for somebody; several items can wait at once.  | `"completed" \| "current" \| "pending" \| "rejected" \| "skipped"` | `'completed'` |
| `stateText`          | `state-text`    | Your words for the state, such as "Returned".                  | `string`                                                           | `''`          |
| `timeZone`           | `time-zone`     | IANA time zone for the times. Without it, the one of the user. | `string \| undefined`                                              | `undefined`   |


## Slots

| Slot        | Description                         |
| ----------- | ----------------------------------- |
|             | A comment or links, always visible. |
| `"details"` | What the user can open.             |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
