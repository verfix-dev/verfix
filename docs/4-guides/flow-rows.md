# Repeat a flow with named rows

Add a nonempty list of rows to a flow with an ID. Each row provides string values for type and select_option inputs and assertion values (including inline checks when supported).

```json
{
  "id": "search",
  "clearState": true,
  "rows": [
    { "id": "one", "values": { "term": "tea", "expected": "1 result" } },
    { "id": "none", "values": { "term": "xyz", "expected": "0 results" } }
  ],
  "steps": [
    { "action": "navigate", "url": "/search" },
    { "action": "type", "selector": "#search", "value": "{{row.term}}" },
    { "action": "click", "selector": "#submit" }
  ],
  "assertions": [{ "type": "text_visible", "value": "{{row.expected}}" }]
}
```

Run `verfix flows` to list the expanded names. Run all rows with `verfix run` or rerun one with `verfix run --flow search:none`. Use `--full` to see successful and failed assertions by flow name. The CLI expands before selection and rejects duplicate IDs or missing fields. IDs use letters, digits, underscores and dashes. Keep environment substitutions separate from row expressions.

Each row is a regular sequential flow. A step crash can stop later rows. Storage settings apply per row. The example clears cookies and web storage and navigates again. It does not reset IndexedDB or backend data. Avoid shared saveState names unless overwriting the same session is intentional. Use synthetic inputs because flow data may appear in traces.
