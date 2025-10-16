'use server'

import prisma from '@/prisma/client'

export async function getTransactions() {
  try {
    const transactions = await prisma.transactions.findMany({
      orderBy: {
        created_at: 'desc',
      },
    })

    return transactions.map(tx => ({
      id: tx.id,
      created_at: tx.created_at,
      amount: tx.amount ? parseFloat(tx.amount.toString()) : null,
      blumon_id: tx.blumon_id,
      art_piece_id: tx.art_piece_id,
    }))
  } catch (error) {
    console.error('Error fetching transactions:', error)
    throw new Error('Failed to fetch transactions')
  }
}

interface CreateTransactionInput {
  amount: number
  blumon_id: string
  art_piece_id: string
}

export async function createTransaction(input: CreateTransactionInput) {
  try {
    const transaction = await prisma.transactions.create({
      data: {
        amount: input.amount,
        blumon_id: input.blumon_id,
        art_piece_id: input.art_piece_id,
      },
    })

    return {
      id: transaction.id,
      created_at: transaction.created_at,
      amount: transaction.amount ? parseFloat(transaction.amount.toString()) : null,
      blumon_id: transaction.blumon_id,
      art_piece_id: transaction.art_piece_id,
    }
  } catch (error) {
    console.error('Error creating transaction:', error)
    throw error instanceof Error ? error : new Error('Failed to create transaction')
  }
}

interface ChargeRequest {
  amount: number
  currency: string
  customerInformation: {
    firstName: string
    lastName: string
    middleName?: string
    email: string
    phone1: string
    city: string
    address1: string
    postalCode: string
    state: string
    country: string
    ip: string
  }
  noPresentCardData: {
    cardNumber: string
    cvv: string
    cardholderName: string
    expirationYear: string
    expirationMonth: string
  }
}

interface ChargeResponse {
  success: boolean
  transactionId?: string
  error?: string
  data?: Record<string, unknown>
}

export async function processPayment(request: ChargeRequest): Promise<ChargeResponse> {
  try {
    const response = await fetch(
      'https://nzdkhifaudgavbkwwsoy.supabase.co/functions/v1/charge-function',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      }
    )

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      return {
        success: false,
        error: errorData.message || 'Payment failed',
      }
    }

    const data = await response.json()

    return {
      success: true,
      transactionId: data.transactionId || data.id,
      data,
    }
  } catch (error) {
    console.error('Error processing payment:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Payment processing failed',
    }
  }
}
