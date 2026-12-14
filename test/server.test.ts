import { describe, it, expect } from 'vitest';
import { Client, type CallToolResult } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { createServer } from '../src/mcp-server.js';

async function withClient<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const [clientT, serverT] = InMemoryTransport.createLinkedPair();
  await createServer().connect(serverT);
  const client = new Client({ name: 'test', version: '0.0.0' });
  await client.connect(clientT);
  try {
    return await fn(client);
  } finally {
    await client.close();
  }
}

function textBlock(res: CallToolResult): string {
  const block = res.content[0];
  expect(block).toMatchObject({ type: 'text' });
  if (block?.type !== 'text') throw new Error('expected text content');
  return block.text;
}

function toolJson(res: CallToolResult): unknown {
  expect(res.isError).not.toBe(true);
  return JSON.parse(textBlock(res));
}

async function expectInvalid(client: Client, name: string, args: Record<string, unknown>) {
  const res = await client.callTool({ name, arguments: args });
  expect(res.isError).toBe(true);
  expect(textBlock(res)).toMatch(/validation/i);
}

const loan = { principal: 100_000, annualRatePct: 36, months: 12 };

describe('MCP', () => {
  it('lists tools with title, description and input schema', async () => {
    await withClient(async (client) => {
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name).sort()).toEqual(['calculate_loan_payment', 'score_applicant', 'validate_clabe']);
      for (const tool of tools) {
        expect(tool.title).toEqual(expect.any(String));
        expect(tool.title!.length).toBeGreaterThan(0);
        expect(tool.description).toEqual(expect.any(String));
        expect(tool.description!.length).toBeGreaterThan(0);
        expect(tool.inputSchema).toEqual(expect.objectContaining({ type: 'object', properties: expect.any(Object) }));
      }
    });
  });

  it('rejects an unknown tool', async () => {
    await withClient(async (client) => {
      await expect(client.callTool({ name: 'nope', arguments: {} })).rejects.toThrow(/not found/);
    });
  });

  describe('calculate_loan_payment', () => {
    it('returns a payment rounded to 2 decimals when the schedule is omitted', async () => {
      await withClient(async (client) => {
        const body = toolJson(await client.callTool({ name: 'calculate_loan_payment', arguments: loan }));
        expect(body).toEqual({ payment: 10046.21 });
      });
    });

    it('returns only the payment when includeSchedule is false', async () => {
      await withClient(async (client) => {
        const body = toolJson(await client.callTool({
          name: 'calculate_loan_payment',
          arguments: { ...loan, includeSchedule: false },
        }));
        expect(body).toEqual({ payment: 10046.21 });
      });
    });

    it('includes the amortization schedule when requested', async () => {
      await withClient(async (client) => {
        const body = toolJson(await client.callTool({
          name: 'calculate_loan_payment',
          arguments: { ...loan, includeSchedule: true },
        })) as { payment: number; totalInterest: number; rows: unknown[] };
        expect(body.payment).toBe(10046.21);
        expect(body.totalInterest).toEqual(expect.any(Number));
        expect(body.rows).toHaveLength(12);
      });
    });

    it.each([
      { ...loan, principal: 0 },
      { ...loan, months: 0 },
      { ...loan, annualRatePct: 201 },
    ])('rejects invalid input %j', async (args) => {
      await withClient((client) => expectInvalid(client, 'calculate_loan_payment', args));
    });
  });

  describe('score_applicant', () => {
    it('approves a healthy profile', async () => {
      await withClient(async (client) => {
        const res = await client.callTool({
          name: 'score_applicant',
          arguments: { monthlyIncome: 30000, monthlyDebt: 3000, requestedPayment: 4000, monthsEmployed: 24, latePayments12m: 0 },
        });
        expect(res.content[0]).toMatchObject({ type: 'text' });
        expect(toolJson(res)).toMatchObject({ decision: 'APPROVE', reasons: [] });
      });
    });

    it('rejects a weak profile', async () => {
      await withClient(async (client) => {
        const res = await client.callTool({
          name: 'score_applicant',
          arguments: { monthlyIncome: 20000, monthlyDebt: 6000, requestedPayment: 5000, monthsEmployed: 3, latePayments12m: 1 },
        });
        expect(res.content[0]).toMatchObject({ type: 'text' });
        expect(toolJson(res)).toMatchObject({ decision: 'REJECT' });
      });
    });

    it('rejects a non-positive income', async () => {
      await withClient((client) => expectInvalid(client, 'score_applicant', {
        monthlyIncome: -1,
        monthlyDebt: 0,
        requestedPayment: 0,
        monthsEmployed: 12,
        latePayments12m: 0,
      }));
    });
  });

  describe('validate_clabe', () => {
    it('strips spaces and identifies the bank', async () => {
      await withClient(async (client) => {
        const body = toolJson(await client.callTool({
          name: 'validate_clabe',
          arguments: { clabe: '0020 1007 7777 7777 71' },
        }));
        expect(body).toMatchObject({ valid: true, bank: 'Banamex' });
      });
    });

    it('returns a reason for a bad check digit', async () => {
      await withClient(async (client) => {
        const body = toolJson(await client.callTool({
          name: 'validate_clabe',
          arguments: { clabe: '002010077777777772' },
        }));
        expect(body).toMatchObject({ valid: false, reason: expect.any(String) });
      });
    });

    it('returns a reason when the length is wrong', async () => {
      await withClient(async (client) => {
        const body = toolJson(await client.callTool({
          name: 'validate_clabe',
          arguments: { clabe: '12345' },
        }));
        expect(body).toMatchObject({ valid: false, reason: expect.any(String) });
      });
    });
  });
});
