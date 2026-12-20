import { describe, expect, it, vi } from "vitest";
import {
  androidGatewayAdapter,
  consoleAdapter,
  selectAdapter,
} from "../../supabase/functions/send-sms/adapters";

describe("send-sms adapters", () => {
  it("console adapter logs the message", async () => {
    const log = vi.fn();
    await consoleAdapter(log).send({
      to: "+237699000001",
      body: "code 123456",
    });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("+237699000001"));
  });

  it("android gateway posts to /messages with basic auth", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const adapter = androidGatewayAdapter(
      {
        SMS_GATEWAY_URL: "https://gw.example/",
        SMS_GATEWAY_USER: "u",
        SMS_GATEWAY_TOKEN: "t",
      },
      fetchMock as unknown as typeof fetch,
    );
    await adapter.send({ to: "+237699000001", body: "hello" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://gw.example/messages");
    expect(init.headers.Authorization).toBe(`Basic ${btoa("u:t")}`);
    expect(JSON.parse(init.body)).toEqual({
      message: "hello",
      phoneNumbers: ["+237699000001"],
    });
  });

  it("android gateway surfaces HTTP failures", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 502 });
    const adapter = androidGatewayAdapter(
      {
        SMS_GATEWAY_URL: "https://gw.example",
        SMS_GATEWAY_USER: "u",
        SMS_GATEWAY_TOKEN: "t",
      },
      fetchMock as unknown as typeof fetch,
    );
    await expect(adapter.send({ to: "+1", body: "x" })).rejects.toThrow(/502/);
  });

  it("selectAdapter defaults to console and rejects unknown providers", () => {
    expect(selectAdapter({}).name).toBe("console");
    expect(() => selectAdapter({ SMS_PROVIDER: "carrier-pigeon" })).toThrow(
      /Unsupported/,
    );
    expect(() => selectAdapter({ SMS_PROVIDER: "android_gateway" })).toThrow(
      /requires/,
    );
  });
});
