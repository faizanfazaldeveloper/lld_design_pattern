# LLD Design Patterns

A personal playground for learning Low-Level Design (LLD) and design patterns. Each pattern is practised through small, runnable JavaScript examples built around realistic problems.

## Patterns

| Pattern | Example | Problem solved |
| --- | --- | --- |
| Strategy | [strategy_pattern.js](strategy_pattern.js) | Payment routing: pick a payment provider using a per-merchant rule |
| Strategy | [retry_policies_webhook.js](retry_policies_webhook.js) | Webhook retries: no retry, fixed delay or exponential backoff, switchable per merchant |
| Strategy | [payment_reconciliation.js](payment_reconciliation.js) | Payment reconciliation: match provider report rows to internal transactions |
| Singleton | [singleton_pattern.js](singleton_pattern.js) | One shared config, logger and DB connection pool: eager, lazy and thread-safe initialization |

More patterns will be added as I learn them.

## Running an example

Requires [Node.js](https://nodejs.org/).

```bash
node strategy_pattern.js
node retry_policies_webhook.js
node payment_reconciliation.js
node singleton_pattern.js
```

## Strategy Pattern

The Strategy pattern moves each algorithm into its own class behind a common interface. The behavior can then be chosen or swapped at runtime, and new behaviors can be added without touching existing code (Open/Closed Principle).

All three examples follow the same shape:

- **Base strategy:** defines the method every strategy implements.
- **Concrete strategies:** one class per rule.
- **Context** (merchant or provider): holds the current strategy and can switch it at runtime.
- **Service:** calls the context's strategy and never knows which rule it is running.

### 1. Payment routing

A payment gateway must choose one provider from a list of eligible providers. Each merchant configures its own routing rule.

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

**Classes:** `paymentStrategy`, `lowestFeesStrategy`, `highestApprovalRateStrategy`, `Merchant`, `paymentRoutingService`

**Output:** lowest fee → Provider B (1.7%); highest approval rate → Provider C (96%)

### 2. Webhook retry policies

When a webhook delivery fails, the service asks the merchant's retry policy how many seconds to wait before the next attempt. `null` means stop retrying.

| Policy | Attempt 1 | Attempt 2 | Attempt 3 | Attempt 4 |
| --- | --- | --- | --- | --- |
| No retry | `null` | – | – | – |
| Fixed delay | 30s | 30s | 30s | `null` |
| Exponential backoff | 10s | 20s | 40s | `null` |

**Classes:** `RetryPolicy`, `NoRetryPolicy`, `FixedDelayPolicy`, `ExponentialBackoffPolicy`, `Merchant`, `WebhookDeliveryService`

### 3. Payment reconciliation

Each row in a provider's settlement report must be matched to an internal transaction. Each provider uses its own matching rule, and every match returns one of three outcomes: `matched`, `not_found` or `ambiguous`.

| Strategy | How it matches |
| --- | --- |
| Reference match | Same provider reference |
| Amount and time match | Same amount and currency, within ±5 minutes |
| Reference with fallback | Reference match first; amount and time only when nothing is found (not when the result is ambiguous) |

The fallback strategy is built from the other two strategies, which shows that strategies can be composed.

**Classes:** `MatchingStrategy`, `ReferenceMatchStrategy`, `AmountAndTimeMatchStrategy`, `ReferenceWithFallbackStrategy`, `PaymentProvider`, `ReconciliationService`

**Key takeaway:** Separate what changes (the rules) from what stays stable (the service that uses them). Adding a new rule then means adding a new class, not editing working code.

## Singleton Pattern

The Singleton pattern makes sure a class has exactly one instance and gives the whole app one way to reach it. Calling `new` directly throws an error; callers use `getInstance()`.

The example is a payment service that shares one config, one logger and one database connection pool.

| Initialization | Class | When the instance is created | Use when |
| --- | --- | --- | --- |
| Eager | `AppConfig` | When the class loads | The object is cheap and always needed |
| Lazy | `Logger` | On the first `getInstance()` call | The object is costly or might not be used |
| Thread-safe lazy | `Database` | On first use, exactly once even under concurrent calls | Setup is async (e.g. opening connections) |

**Thread safety in JavaScript:** JavaScript runs on one thread, so a plain lazy check is safe for synchronous code. The race appears with async setup: while the first caller is waiting for the connection, other callers also see "no instance" and create their own. `UnsafeDatabase` shows the bug (5 concurrent calls create 5 databases). `Database` fixes it by caching the promise of the instance, so every caller awaits the same one. This plays the role of the lock used in Java or C++.

**Real use cases:** configuration manager, logger, database connection pool, cache client, rate limiter.

**Downside:** a singleton is global state, which makes testing harder and hides dependencies. Prefer passing the instance in (dependency injection) when you can.
