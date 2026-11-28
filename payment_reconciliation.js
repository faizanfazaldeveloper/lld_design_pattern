// 1. Base Strategy (Contract)

// Helper to standardize the 3 possible outcomes
function resolveOutcome(matches) {
  if (matches.length === 1) {
    return { status: "matched", transactionId: matches[0].id };
  }
  if (matches.length === 0) {
    return { status: "not_found" };
  }
  return { status: "ambiguous" };
}

// 1. Base Strategy (Contract)
class MatchingStrategy {
  match(reportRow, internalTransactions) {
    throw new Error("match() must be implemented by subclasses");
  }
}

// 2. Concrete Strategy A: Reference Match
class ReferenceMatchStrategy extends MatchingStrategy {
  match(reportRow, internalTransactions) {
    if (!reportRow.providerReference) {
      return { status: "not_found" };
    }

    const matches = internalTransactions.filter(
      (tx) => tx.providerReference === reportRow.providerReference
    );

    return resolveOutcome(matches);
  }
}

// 3. Concrete Strategy B: Amount and Time Match (±5 minutes)
class AmountAndTimeMatchStrategy extends MatchingStrategy {
  constructor(toleranceMinutes = 5) {
    super();
    this.toleranceMs = toleranceMinutes * 60 * 1000;
  }

  match(reportRow, internalTransactions) {
    const reportTime = new Date(reportRow.timestamp).getTime();

    const matches = internalTransactions.filter((tx) => {
      const sameAmount = tx.amount === reportRow.amount;
      const sameCurrency = tx.currency === reportRow.currency;
      const timeDiff = Math.abs(new Date(tx.timestamp).getTime() - reportTime);

      return sameAmount && sameCurrency && timeDiff <= this.toleranceMs;
    });

    return resolveOutcome(matches);
  }
}

// 4. Concrete Strategy C: Reference With Fallback (Composes A & B)
class ReferenceWithFallbackStrategy extends MatchingStrategy {
  constructor(primaryStrategy, fallbackStrategy) {
    super();
    this.primaryStrategy = primaryStrategy;
    this.fallbackStrategy = fallbackStrategy;
  }

  match(reportRow, internalTransactions) {
    const primaryResult = this.primaryStrategy.match(reportRow, internalTransactions);

    // Only fall back when zero matches are found (do NOT fall back on "ambiguous")
    if (primaryResult.status === "not_found") {
      return this.fallbackStrategy.match(reportRow, internalTransactions);
    }

    return primaryResult;
  }
}

// 5. Payment Provider (Holds & switches matching rule at runtime)
class PaymentProvider {
  constructor(id, name, matchingStrategy) {
    this.id = id;
    this.name = name;
    this.matchingStrategy = matchingStrategy;
  }

  setMatchingStrategy(strategy) {
    this.matchingStrategy = strategy;
  }

  getMatchingStrategy() {
    return this.matchingStrategy;
  }
}

// 6. Reconciliation Service (Orchestrator)
class ReconciliationService {
  reconcileRow(provider, reportRow, internalTransactions) {
    const strategy = provider.getMatchingStrategy();
    return strategy.match(reportRow, internalTransactions);
  }

  reconcileReport(provider, reportRows, internalTransactions) {
    return reportRows.map((row) => ({
      reportRow: row,
      result: this.reconcileRow(provider, row, internalTransactions),
    }));
  }
}

const internalTransactions = [
  { id: "tx_1", providerReference: "REF_100", amount: 5000, currency: "USD", timestamp: "2026-11-28T10:00:00Z" },
  { id: "tx_2", providerReference: null,      amount: 7500, currency: "USD", timestamp: "2026-11-28T10:02:00Z" },
  { id: "tx_3", providerReference: "REF_DUP", amount: 1200, currency: "USD", timestamp: "2026-11-28T11:00:00Z" },
  { id: "tx_4", providerReference: "REF_DUP", amount: 1200, currency: "USD", timestamp: "2026-11-28T11:01:00Z" },
];

// Instantiate strategies
const refStrategy = new ReferenceMatchStrategy();
const amountTimeStrategy = new AmountAndTimeMatchStrategy(5);
const fallbackStrategy = new ReferenceWithFallbackStrategy(refStrategy, amountTimeStrategy);

// Configure providers
const providerA = new PaymentProvider("prov_a", "Provider A", refStrategy);
const providerB = new PaymentProvider("prov_b", "Provider B", amountTimeStrategy);
const providerC = new PaymentProvider("prov_c", "Provider C", fallbackStrategy);

const reconciler = new ReconciliationService();

// 1. Exact Reference Match -> { status: "matched", transactionId: "tx_1" }
console.log(reconciler.reconcileRow(providerA, {
  providerReference: "REF_100", amount: 5000, currency: "USD", timestamp: "2026-11-28T10:30:00Z"
}, internalTransactions));

// 2. Amount + Time Match (within 5 mins of tx_2) -> { status: "matched", transactionId: "tx_2" }
console.log(reconciler.reconcileRow(providerB, {
  providerReference: null, amount: 7500, currency: "USD", timestamp: "2026-11-28T10:06:00Z"
}, internalTransactions));

// 3. Fallback Strategy (REF_MISSING not found -> falls back to amount/time -> tx_2)
console.log(reconciler.reconcileRow(providerC, {
  providerReference: "REF_MISSING", amount: 7500, currency: "USD", timestamp: "2026-11-28T10:04:00Z"
}, internalTransactions));

// 4. Ambiguous Match (2 transactions share REF_DUP) -> { status: "ambiguous" }
console.log(reconciler.reconcileRow(providerC, {
  providerReference: "REF_DUP", amount: 1200, currency: "USD", timestamp: "2026-11-28T11:00:00Z"
}, internalTransactions));

// 5. Not Found (outside 5-minute window) -> { status: "not_found" }
console.log(reconciler.reconcileRow(providerB, {
  providerReference: null, amount: 7500, currency: "USD", timestamp: "2026-11-28T10:15:00Z"
}, internalTransactions));