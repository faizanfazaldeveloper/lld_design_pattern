class PaymentProviders {
    constructor(id, name, fees, approvalRates) {
        this.id = id;
        this.name = name;
        this.fees = fees;
        this.approvalRates = approvalRates
    }
}


class paymentStrategy {
    selectProvider() {
        throw new Error('select Method Are only called by sub class')
    }
}

class lowestFeesStrategy extends paymentStrategy {
    selectProvider(eligibleProviders) {
        if (!eligibleProviders || eligibleProviders.length === 0) return null;

        let bestProvider = eligibleProviders[0];

        for (let i = 1; i < eligibleProviders.length; i++) {
            if (bestProvider.fees > eligibleProviders[i].fees) {
                bestProvider = eligibleProviders[i];
            }
        }

        return bestProvider
    }
}

class highestApprovalRateStrategy extends paymentStrategy {
    selectProvider(eligibleProviders) {
        if (!eligibleProviders || eligibleProviders.length === 0) return null;

        let bestProvider = eligibleProviders[0];

        for (let i = 1; i < eligibleProviders.length; i++) {
            if (bestProvider.approvalRates < eligibleProviders[i].approvalRates) {
                bestProvider = eligibleProviders[i];
            }
        }

        return bestProvider
    }
}


class Merchant {
    constructor(id, paymentStrategy) {
        this.id = id;
        this.paymentStrategy = paymentStrategy;
    }
    getMerchatStrategy() {
        return this.paymentStrategy
    }
    setMerchatStrategy(paymentStrategy) {
        this.paymentStrategy = paymentStrategy;
    }
}

class paymentRoutingService{
    routePayment(merchant, eligibleProviders) {
   const strategy = merchant.getMerchatStrategy();
   return strategy.selectProvider(eligibleProviders);

    }
}

const providers = [
  new PaymentProviders("prov_a", "Provider A", 2.1, 91),
  new PaymentProviders("prov_b", "Provider B", 1.7, 85),
  new PaymentProviders("prov_c", "Provider C", 2.4, 96),
];


const merchantA = new Merchant('merchat_a' , new lowestFeesStrategy());
const merchantb = new Merchant('merchat_b' , new highestApprovalRateStrategy());
const routingService = new paymentRoutingService();

console.log(routingService.routePayment(merchantb ,providers ))
console.log(routingService.routePayment(merchantA ,providers ))

