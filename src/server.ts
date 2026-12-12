import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { amortization, monthlyPayment, scoreApplicant, validateClabe } from './finance.js';

export const createServer = () => {
  const server = new McpServer({
    name: 'credit-risk-mcp',
    version: '0.1.0',
  });

  server.registerTool(
    'calculate_loan_payment',
    {
      title: 'Calculate Loan Payment',
      description: 'Fixed monthly payment of an amortizing loan, optionally with the full amortization schedule.',
      inputSchema: z.object({
        principal: z.number().positive().describe('Loan ammount in MXN'),
        annualRatePct: z.number().min(0).max(200).describe('Annual interest rate in percentage, e.g. 36'),
        months: z.number().int().min(1).max(360),
        includeSchedule: z.boolean().optional().default(false).describe('Whether to include the full amortization schedule'),
      })
    },
    async ({ principal, annualRatePct, months, includeSchedule }) => {
      const result = includeSchedule ? amortization(principal, annualRatePct, months)
        : { payment: Math.round(monthlyPayment(principal, annualRatePct, months) * 100) / 100 };
      return {
        content: [{
          type: 'text',
          text: JSON.stringify(result, null, 2),
        }]
      }
    }
  );

  server.registerTool(
    'score_applicant',
    {
      title: 'Score loan applicant',
      description: 'Rule-based risk score from debt-to-income ratio, employment length and late payments. Returns a decision with reasons.',
      inputSchema: z.object({
        monthlyIncome: z.number().positive(),
        monthlyDebt: z.number().min(0),
        requestedPayment: z.number().min(0).describe('Monthly payment of the requested loan'),
        monthsEmployed: z.number().int().min(0),
        latePayments12m: z.number().int().min(0)
      })
    },
    async (input) => ({ content: [{ type: 'text', text: JSON.stringify(scoreApplicant(input), null, 2) }] })
  );

  server.registerTool(
    'validate_clabe',
    {
      title: 'Validate CLABE',
      description: 'Validates a Mexican CLABE interbank account number (18 digits, check digit) and identifies the bank.',
      inputSchema: z.object({ clabe: z.string().describe('18-digit CLABE') })
    },
    async ({ clabe }) => ({ content: [{ type: 'text', text: JSON.stringify(validateClabe(clabe.replace(/\s/g, '')), null, 2) }] })
  );

  return server;
}