# LLD Design Patterns

A personal playground for learning Low-Level Design (LLD) and design patterns. Each pattern is explained through a small, runnable JavaScript example built around a realistic problem.

## Patterns

| Pattern | File | Problem solved |
| --- | --- | --- |
| Strategy | [strategy_pattern.js](strategy_pattern.js) | Payment routing: pick a payment provider using a per-merchant rule |
| Strategy | [retry_policies_webhook.js](retry_policies_webhook.js) | Webhook retries: no retry, fixed delay or exponential backoff, switchable per merchant |

More patterns will be added as I learn them.

## Running an example

Requires [Node.js](https://nodejs.org/).

```bash
node strategy_pattern.js
```

## Strategy Pattern — Payment routing

**Problem:** A payment gateway must choose one provider from a list of eligible providers. Each merchant can configure its own routing rule and switch it at runtime.

| Provider | Fee | Approval rate |
| --- | --- | --- |
| Provider A | 2.1% | 91% |
| Provider B | 1.7% | 85% |
| Provider C | 2.4% | 96% |

**Requirements**

1. Lowest fee: select the eligible provider with the lowest fee.
2. Highest approval rate: select the eligible provider with the highest approval rate.
3. Each merchant can switch its routing rule at runtime.
4. On a tie, choose the first eligible provider in the list.
5. If the eligible list is empty, return `null`.
6. A new rule can be added later without modifying the routing service.

**Design**

- `paymentStrategy`: the base strategy with a `selectProvider(eligibleProviders)` method.
- `lowestFeesStrategy` and `highestApprovalRateStrategy`: concrete strategies.
- `Merchant`: holds its current strategy; `setMerchatStrategy()` swaps it at runtime.
- `paymentRoutingService`: asks the merchant's strategy to pick a provider. It never knows which rule is used, so adding a new strategy needs no change here.

**Output**

- Lowest fee → Provider B (1.7%)
- Highest approval rate → Provider C (96%)

**Key takeaway:** The Strategy pattern moves each algorithm into its own class behind a common interface, so the behavior can be chosen or swapped at runtime and new behaviors can be added without touching existing code (Open/Closed Principle).
