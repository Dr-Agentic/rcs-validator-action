# RCS Message Validator Action

A GitHub Action that validates RCS Business Messaging JSON templates against GSMA Universal Profile specifications.

## Features

- ✅ Validates `contentMessage` wrapper
- ✅ Checks text length limits (3072 chars)
- ✅ Validates suggestion counts (max 4)
- ✅ Checks card orientations (VERTICAL/HORIZONTAL)
- ✅ Validates media heights (SHORT/MEDIUM/TALL)
- ✅ Enforces HTTPS for media URLs
- ✅ Title/description length validation
- ✅ Strict mode for warnings-as-errors

## Usage

```yaml
name: Validate RCS Templates
on: [push, pull_request]
jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: Dr-Agentic/rcs-validator-action@v1
        with:
          template-path: './templates'
          strict: 'false'
          check-urls: 'false'
```

## Inputs

| Input | Description | Required | Default |
|-------|-------------|----------|---------|
| `template-path` | Path to template file or directory | No | `.` |
| `strict` | Fail on warnings | No | `false` |
| `check-urls` | Verify media URLs are reachable | No | `false` |

## Outputs

| Output | Description |
|--------|-------------|
| `valid-count` | Number of valid templates |
| `invalid-count` | Number of invalid templates |
| `results` | JSON with detailed results |

## License

MIT