process.env.MODE = "fiber";
process.env.PORT ||= "4318";
await import("../server/main.ts");
