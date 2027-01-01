# Cushion

**Live site: https://boandme.github.io/cushion/**

How much should you set aside for medical bills? Cushion estimates the distribution of a person's yearly
out-of-pocket health spending from a few non-identifying answers, using a machine-learning model trained on the
US Medical Expenditure Panel Survey (MEPS), and turns it into a savings cushion (the amount that covered 50%, 75%,
90% or 95% of people like them), a savings target with the gap from what you have and a monthly pace (capped by
the plan's out-of-pocket maximum when that is lower), the chance a given savings amount falls short, a household
total with its own target and monthly pace, a printout to share with whoever manages the money, and, for people with a job-based plan, how much of the cushion to put in a health FSA: the amount where a dollar's tax saving equals its chance of going unspent and being forfeited (2026 IRS limit $3,400, carryover $680), with the arithmetic shown side by side for putting in nothing, the best amount and the whole target.

Who it is for: US households setting next year's savings goal for medical bills.

The site is one continuous page. It opens with a sentence you finish in place ("I am 52, a woman in the South, with
private cover ..."), where every underlined word is a control. Under it, 100 people like you stand as 100 bars, from
the smallest yearly bill to the largest, read from the model's stored distribution for your group. A savings line
crosses all of them: drag it up or down (or focus it and use the arrow keys) and "your $1,000 covers a full year for
58 of 100" updates as it moves; bars under the line are covered in white, the part above is what they would still
have owed, in red. The line stops at the amount that covered 9 in 10. The plan, the FSA amount and the household follow.

![100 people like you and the savings line across them](docs/screenshots/02-hundred.png)

![The estimate: a savings target, the gap and a monthly pace](docs/screenshots/03-estimate.png)

![How much to put in a health FSA, three amounts side by side](docs/screenshots/04-fsa-amount.png)

Educational estimate, not financial or medical advice.

## Run it (3 commands)

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 36 tests, including a check that the web model routes 300 real records exactly like scikit-learn
```

Requires Node 20+. No API keys, no environment variables; hosted on GitHub Pages, where the API handlers (`route.api.ts`) run in the browser.

## Retrain the model (optional)

```bash
pip install pandas numpy scikit-learn pyreadstat
# download h233dta.zip (2021), h243dta.zip (2022), h251dta.zip (2023) from https://meps.ahrq.gov and unzip into ./meps
python3 scripts/train.py ./meps
```

Writes `model/cushion-tree.json` (the deployed tree, refit on 2022–2023) and `model/evaluation.json` (model
selection on 2021→2022, final test 2021–2022→2023, baselines, bootstrap, calibration, subgroups).

## Test the FSA amount (optional)

```bash
python3 scripts/fsa_backtest.py ./meps   # writes model/fsa-backtest.json
```

Chooses each 2023 adult's FSA amount from a model trained on 2021–2022 and scores it against what they really paid in 2023, beside simpler ways of choosing.

## What's where

- `scripts/train.py`: data loading, features, baselines, model selection, out-of-time test, export
- `lib/model.ts`: tree routing, plain-language rules, distribution functions, household simulation, and the one-answer comparisons ("which answers move your 9-in-10 amount": a condition left off, health one step either way, ten years either way; coverage is left out on purpose), and the drift-adjusted 9-in-10 level from the test-year calibration (stated 90% covered 88.6%, so 91.3% is shown as the drift-adjusted cushion)
- `lib/hundred.ts`, `components/Hundred.tsx`: the 100 bills at the group's centiles, how many of 100 a savings amount covers (tested to equal the estimate), and the savings line
- `lib/fsa.ts`: the health FSA amount (expected tax saved against expected forfeit, best amount = carryover + the spending quantile at the tax rate); sources: IRS Rev. Proc. 2025-32 section 3.15, Publication 969, Topic 751
- `lib/link.ts`: the answers as a short link, made only when someone presses "Copy a link to these answers" and read back in the browser
- `app/api/estimate`, `app/api/household`: predictions
- `data/sample_meps_2023.csv`: 300 sample records (inputs, outcome, weight, assigned leaf) from the 2023 public-use file

## Results (test year 2023, never used for any choice)

| Model | 90th percentile pinball loss | coverage at 90th |
|---|---|---|
| Everyone the same | 557.7 | 88.9% |
| Age band x coverage table | 518.9 | 88.6% |
| **Cushion (distribution tree)** | **500.3** | **88.6%** |
| Gradient boosting per quantile (benchmark) | 493.7 | 87.8% |

Paired bootstrap: the tree's 90th-percentile loss is 10.3% lower than the unconditional baseline (95% interval 8.9–11.7%)
and 3.6% lower than the lookup table (2.6–4.5%); it is 1.4% higher than gradient boosting (0.6–2.1%), which is
less well calibrated and can't explain itself. Full details on the "How well it works" page.

## Data and licences

- AHRQ MEPS public-use files (US government work). Users must not attempt to identify individuals.
- Code: MIT licence.
