// Singleton Pattern
// The idea is simple: some things should exist only ONCE in the whole app.
// Think of the app config, the logger or the database connection.
// If every file made its own copy, we'd waste memory and things would get out of sync.
// So the class creates one object, keeps it, and hands out that same object every time.


// 1. Eager Singleton: AppConfig
// "Eager" means we create the object right away, as soon as the class loads.
// Good for small things we always need, like settings.
class AppConfig {
  static instance = new AppConfig(); // made immediately, nobody had to ask

  constructor() {
    // If an instance already exists, don't let anyone make a second one
    if (AppConfig.instance) {
      throw new Error("Don't use new. Call AppConfig.getInstance()");
    }
    console.log("AppConfig created (eager)");
    this.currency = "USD";
    this.maxRetries = 3;
  }

  static getInstance() {
    return AppConfig.instance; // it's already there, just return it
  }
}


// 2. Lazy Singleton: Logger
// "Lazy" means we wait. The object is only created the first time someone needs it.
// Good for heavy things we might not even use.
class Logger {
  static instance = null; // nothing yet

  constructor() {
    if (Logger.instance) {
      throw new Error("Don't use new. Call Logger.getInstance()");
    }
    console.log("Logger created (lazy)");
  }

  static getInstance() {
    // First call: create it. Every call after that: reuse it.
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  log(message) {
    console.log(`[LOG] ${message}`);
  }
}


// 3. Thread-Safe Singleton: Database
// JavaScript runs on a single thread, so the lazy version above is already safe...
// until we add "await". Connecting to a database takes time, and while we wait,
// other requests can come in, see "no instance yet", and create their own copy.

// 3a. The WRONG way: this one breaks when many requests arrive together
class UnsafeDatabase {
  static instance = null;
  static timesCreated = 0;

  static async getInstance() {
    if (!UnsafeDatabase.instance) {
      const db = new UnsafeDatabase();
      await db.connect(); // while we wait here, other callers sneak past the "if" above
      UnsafeDatabase.instance = db;
    }
    return UnsafeDatabase.instance;
  }

  constructor() {
    UnsafeDatabase.timesCreated++;
  }

  async connect() {
    await wait(100); // pretend this is a slow network call
  }
}

// 3b. The RIGHT way: save the promise, not the finished object
// We store the promise BEFORE waiting on anything.
// So the 2nd, 3rd, 4th caller find that promise and simply wait on the same one.
class Database {
  static instancePromise = null;
  static timesCreated = 0;

  static getInstance() {
    if (!Database.instancePromise) {
      Database.instancePromise = Database.create();
    }
    return Database.instancePromise;
  }

  static async create() {
    const db = new Database();
    await db.connect();
    return db;
  }

  constructor() {
    Database.timesCreated++;
  }

  async connect() {
    await wait(100);
    console.log("Database connected");
  }

  query(sql) {
    return `ran: ${sql}`;
  }
}


// 4. Real use: a PaymentService that uses all three singletons
// No matter how many payments we process, they all share the same config, logger and database.
class PaymentService {
  async charge(merchantId, amount) {
    const config = AppConfig.getInstance();
    const logger = Logger.getInstance();
    const db = await Database.getInstance();

    logger.log(`Charging ${amount} ${config.currency} for ${merchantId}`);
    return db.query(`save payment for ${merchantId}`);
  }
}

// small helper to fake a delay
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}


// Let's try it out
async function main() {
  console.log("\n--- 1. Eager ---");
  // AppConfig was already created above, before this line even ran
  console.log("Same config?", AppConfig.getInstance() === AppConfig.getInstance()); // true

  console.log("\n--- 2. Lazy ---");
  const logger1 = Logger.getInstance(); // created right now
  const logger2 = Logger.getInstance(); // reused
  console.log("Same logger?", logger1 === logger2); // true

  // Trying to sneak in a second copy with "new" fails
  try {
    new Logger();
  } catch (error) {
    console.log("Blocked:", error.message);
  }

  console.log("\n--- 3. Five requests at the same time ---");
  const fiveRequests = () => Array.from({ length: 5 });

  await Promise.all(fiveRequests().map(() => UnsafeDatabase.getInstance()));
  console.log("Unsafe version created:", UnsafeDatabase.timesCreated, "databases"); // 5, that's the bug

  await Promise.all(fiveRequests().map(() => Database.getInstance()));
  console.log("Safe version created:", Database.timesCreated, "database"); // 1

  console.log("\n--- 4. Payments ---");
  const payments = new PaymentService();
  await payments.charge("merchant_a", 5000);
  await payments.charge("merchant_b", 7500);
  console.log("Databases after payments:", Database.timesCreated); // still 1
}

main();


// Where you'll see Singletons in real projects:
// - Config: one place for all app settings
// - Logger: everyone writes to the same log
// - Database connection pool: connecting is slow and expensive, so share one
// - Cache: one shared cache, otherwise it's not much of a cache
// - Rate limiter: the request counter has to be shared to be correct
//
// Fun fact: in Node.js, files are cached after the first require/import.
// So `module.exports = new Logger()` already gives you a singleton for free.
//
// Be careful though: a singleton is basically a global variable.
// It makes testing harder, so don't use it for everything.
