// 1. Base Strategy (Contract)
class RetryPolicy {
  getNextRetryDelay(failedAttempts) {
    throw new Error("getNextRetryDelay() must be implemented by subclasses");
  }
}

// 2. Concrete Strategy A: No Retry
class NoRetryPolicy extends RetryPolicy {
  getNextRetryDelay(failedAttempts) {
    return null;
  }
}

// 3. Concrete Strategy B: Fixed Delay (30s for up to 3 retries)
class FixedDelayPolicy extends RetryPolicy {
  constructor(delaySeconds = 30, maxRetries = 3) {
    super();
    this.delaySeconds = delaySeconds;
    this.maxRetries = maxRetries;
  }

  getNextRetryDelay(failedAttempts) {
    if (failedAttempts < 1 || failedAttempts > this.maxRetries) {
      return null;
    }
    return this.delaySeconds;
  }
}

// 4. Concrete Strategy C: Exponential Backoff (10s, 20s, 40s, then stop)
class ExponentialBackoffPolicy extends RetryPolicy {
  constructor(baseDelaySeconds = 10, maxRetries = 3) {
    super();
    this.baseDelaySeconds = baseDelaySeconds;
    this.maxRetries = maxRetries;
  }

  getNextRetryDelay(failedAttempts) {
    if (failedAttempts < 1 || failedAttempts > this.maxRetries) {
      return null;
    }
    // Attempt 1 -> 10 * 2^0 = 10
    // Attempt 2 -> 10 * 2^1 = 20
    // Attempt 3 -> 10 * 2^2 = 40
    return this.baseDelaySeconds * Math.pow(2, failedAttempts - 1);
  }
}

// 5. Merchant (Holds & switches policy at runtime)
class Merchant {
  constructor(id, retryPolicy) {
    this.id = id;
    this.retryPolicy = retryPolicy;
  }

  setRetryPolicy(policy) {
    this.retryPolicy = policy;
  }

  getRetryPolicy() {
    return this.retryPolicy;
  }
}

// 6. Webhook Delivery Service (Orchestrator)
class WebhookDeliveryService {
  calculateNextRetry(merchant, failedAttempts) {
    const policy = merchant.getRetryPolicy();
    return policy.getNextRetryDelay(failedAttempts);
  }
}

const noRetry = new NoRetryPolicy();
const fixedDelay = new FixedDelayPolicy(30, 3);
const expBackoff = new ExponentialBackoffPolicy(10, 3);

const deliveryService = new WebhookDeliveryService();

// 1. Test No Retry
const merchantA = new Merchant("merchant_a", noRetry);
console.log("No Retry (Attempt 1):", deliveryService.calculateNextRetry(merchantA, 1)); // null

// 2. Test Fixed Delay
const merchantB = new Merchant("merchant_b", fixedDelay);
console.log("Fixed (Attempt 1):", deliveryService.calculateNextRetry(merchantB, 1)); // 30
console.log("Fixed (Attempt 2):", deliveryService.calculateNextRetry(merchantB, 2)); // 30
console.log("Fixed (Attempt 3):", deliveryService.calculateNextRetry(merchantB, 3)); // 30
console.log("Fixed (Attempt 4):", deliveryService.calculateNextRetry(merchantB, 4)); // null

// 3. Test Exponential Backoff
const merchantC = new Merchant("merchant_c", expBackoff);
console.log("Exp (Attempt 1):", deliveryService.calculateNextRetry(merchantC, 1)); // 10
console.log("Exp (Attempt 2):", deliveryService.calculateNextRetry(merchantC, 2)); // 20
console.log("Exp (Attempt 3):", deliveryService.calculateNextRetry(merchantC, 3)); // 40
console.log("Exp (Attempt 4):", deliveryService.calculateNextRetry(merchantC, 4)); // null

// 4. Runtime Policy Switch
merchantA.setRetryPolicy(expBackoff);
console.log("Merchant A after switch (Attempt 2):", deliveryService.calculateNextRetry(merchantA, 2)); // 20