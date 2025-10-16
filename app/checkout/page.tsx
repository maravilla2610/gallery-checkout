'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { getArtPieceById } from '@/app/actions/art-pieces'
import { processPayment, createTransaction } from '@/app/actions/transactions'
import type { ArtPiece } from '@/lib/schemas/art-piece.schema'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import { User, Mail, Phone, MapPin, CreditCard, Calendar, Lock } from 'lucide-react'

const checkoutSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  middleName: z.string().optional(),
  email: z.string().email('Invalid email address'),
  phone1: z.string().min(10, 'Phone number must be at least 10 digits'),
  city: z.string().min(1, 'City is required'),
  address1: z.string().min(1, 'Address is required'),
  postalCode: z.string().min(1, 'Postal code is required'),
  state: z.string().min(1, 'State is required'),
  country: z.string().min(2, 'Country code required (e.g., MX)'),
  cardNumber: z.string().min(13, 'Invalid card number').max(19, 'Invalid card number'),
  cvv: z.string().min(3, 'CVV must be 3-4 digits').max(4, 'CVV must be 3-4 digits'),
  cardholderName: z.string().min(1, 'Cardholder name is required'),
  expirationMonth: z.string().min(2, 'Month required (MM)').max(2, 'Month required (MM)'),
  expirationYear: z.string().min(2, 'Year required (YY)').max(2, 'Year required (YY)'),
})

type CheckoutFormData = z.infer<typeof checkoutSchema>

function CheckoutContent() {
  const searchParams = useSearchParams()
  const artPieceId = searchParams.get('artPieceId')
  const [artPiece, setArtPiece] = useState<ArtPiece | null>(null)
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)

  const form = useForm<CheckoutFormData>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      middleName: '',
      email: '',
      phone1: '',
      city: '',
      address1: '',
      postalCode: '',
      state: '',
      country: 'MX',
      cardNumber: '',
      cvv: '',
      cardholderName: '',
      expirationMonth: '',
      expirationYear: '',
    },
  })

  useEffect(() => {
    if (artPieceId) {
      getArtPieceById(artPieceId)
        .then(setArtPiece)
        .catch((error) => {
          console.error('Error fetching art piece:', error)
          toast.error('Failed to load art piece')
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
      toast.error('No art piece ID provided')
    }
  }, [artPieceId])

  const onSubmit = async (data: CheckoutFormData) => {
    if (!artPiece || !artPiece.price) {
      toast.error('Invalid art piece or price')
      return
    }

    setProcessing(true)

    try {
      // Get user's IP (simplified - in production you'd get this server-side)
      const ipResponse = await fetch('https://api.ipify.org?format=json')
      const { ip } = await ipResponse.json()

      const chargeRequest = {
        amount: artPiece.price,
        currency: '484', // MXN currency code
        customerInformation: {
          firstName: data.firstName,
          lastName: data.lastName,
          middleName: data.middleName,
          email: data.email,
          phone1: data.phone1,
          city: data.city,
          address1: data.address1,
          postalCode: data.postalCode,
          state: data.state,
          country: data.country,
          ip: ip || '192.168.1.1',
        },
        noPresentCardData: {
          cardNumber: data.cardNumber.replace(/\s/g, ''),
          cvv: data.cvv,
          cardholderName: data.cardholderName.toUpperCase(),
          expirationYear: data.expirationYear,
          expirationMonth: data.expirationMonth,
        },
      }

      const paymentResult = await processPayment(chargeRequest)

      if (paymentResult.success && paymentResult.transactionId) {
        // Create transaction in database
        await createTransaction({
          amount: artPiece.price,
          blumon_id: paymentResult.transactionId,
          art_piece_id: artPiece.id,
        })

        toast.success('Payment successful!')
        form.reset()
      } else {
        toast.error(paymentResult.error || 'Payment failed')
      }
    } catch (error) {
      console.error('Payment error:', error)
      toast.error('An error occurred during payment processing')
    } finally {
      setProcessing(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Loading...</p>
      </div>
    )
  }

  if (!artPiece) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Art piece not found</p>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <h1 className="text-3xl font-bold mb-8">Checkout</h1>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Art Piece Display */}
        <Card>
          <CardHeader>
            <CardTitle>{artPiece.name}</CardTitle>
            <CardDescription>{artPiece.type}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {artPiece.image && (
              <img
                src={artPiece.image}
                alt={artPiece.name}
                className="w-full h-auto rounded-lg"
              />
            )}
            {artPiece.description && (
              <p className="text-sm text-muted-foreground">{artPiece.description}</p>
            )}
            {artPiece.year && (
              <p className="text-sm">
                <span className="font-semibold">Year:</span> {artPiece.year}
              </p>
            )}
            <div className="pt-4 border-t">
              <p className="text-2xl font-bold">
                ${artPiece.price?.toFixed(2) || '0.00'}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Payment Form */}
        <Card>
          <CardHeader>
            <CardTitle>Payment Information</CardTitle>
            <CardDescription>Enter your details to complete the purchase</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                {/* Customer Information */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-sm">Customer Information</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="firstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>First Name</FormLabel>
                          <FormControl>
                            <InputGroup>
                              <InputGroupInput {...field} />
                              <InputGroupAddon align="inline-end">
                                <User className="size-4" />
                              </InputGroupAddon>
                            </InputGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="lastName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Last Name</FormLabel>
                          <FormControl>
                            <InputGroup>
                              <InputGroupInput {...field} />
                              <InputGroupAddon align="inline-end">
                                <User className="size-4" />
                              </InputGroupAddon>
                            </InputGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <InputGroup>
                            <InputGroupInput type="email" {...field} />
                            <InputGroupAddon align="inline-end">
                              <Mail className="size-4" />
                            </InputGroupAddon>
                          </InputGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="phone1"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone</FormLabel>
                        <FormControl>
                          <InputGroup>
                            <InputGroupInput {...field} />
                            <InputGroupAddon align="inline-end">
                              <Phone className="size-4" />
                            </InputGroupAddon>
                          </InputGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="address1"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address</FormLabel>
                        <FormControl>
                          <InputGroup>
                            <InputGroupInput {...field} />
                            <InputGroupAddon align="inline-end">
                              <MapPin className="size-4" />
                            </InputGroupAddon>
                          </InputGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>City</FormLabel>
                          <FormControl>
                            <InputGroup>
                              <InputGroupInput {...field} />
                              <InputGroupAddon align="inline-end">
                                <MapPin className="size-4" />
                              </InputGroupAddon>
                            </InputGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>State</FormLabel>
                          <FormControl>
                            <InputGroup>
                              <InputGroupInput {...field} />
                              <InputGroupAddon align="inline-end">
                                <MapPin className="size-4" />
                              </InputGroupAddon>
                            </InputGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="postalCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Postal Code</FormLabel>
                          <FormControl>
                            <InputGroup>
                              <InputGroupInput {...field} />
                              <InputGroupAddon align="inline-end">
                                <InputGroupText>#</InputGroupText>
                              </InputGroupAddon>
                            </InputGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="country"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Country</FormLabel>
                          <FormControl>
                            <InputGroup>
                              <InputGroupInput {...field} placeholder="MX" />
                              <InputGroupAddon align="inline-end">
                                <InputGroupText>🌍</InputGroupText>
                              </InputGroupAddon>
                            </InputGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                {/* Card Information */}
                <div className="space-y-3 pt-4 border-t">
                  <h3 className="font-semibold text-sm">Card Information</h3>
                  <FormField
                    control={form.control}
                    name="cardholderName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Cardholder Name</FormLabel>
                        <FormControl>
                          <InputGroup>
                            <InputGroupInput {...field} placeholder="JUAN PEREZ" />
                            <InputGroupAddon align="inline-end">
                              <User className="size-4" />
                            </InputGroupAddon>
                          </InputGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="cardNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Card Number</FormLabel>
                        <FormControl>
                          <InputGroup>
                            <InputGroupInput {...field} placeholder="4916 6639 8056 3980" />
                            <InputGroupAddon align="inline-end">
                              <CreditCard className="size-4" />
                            </InputGroupAddon>
                          </InputGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-3 gap-3">
                    <FormField
                      control={form.control}
                      name="expirationMonth"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Month</FormLabel>
                          <FormControl>
                            <InputGroup>
                              <InputGroupInput {...field} placeholder="12" maxLength={2} />
                              <InputGroupAddon align="inline-end">
                                <Calendar className="size-4" />
                              </InputGroupAddon>
                            </InputGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="expirationYear"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Year</FormLabel>
                          <FormControl>
                            <InputGroup>
                              <InputGroupInput {...field} placeholder="25" maxLength={2} />
                              <InputGroupAddon align="inline-end">
                                <Calendar className="size-4" />
                              </InputGroupAddon>
                            </InputGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="cvv"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>CVV</FormLabel>
                          <FormControl>
                            <InputGroup>
                              <InputGroupInput {...field} placeholder="123" maxLength={4} />
                              <InputGroupAddon align="inline-end">
                                <Lock className="size-4" />
                              </InputGroupAddon>
                            </InputGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={processing}>
                  {processing ? 'Processing...' : `Pay $${artPiece.price?.toFixed(2) || '0.00'}`}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen">
        <p>Loading...</p>
      </div>
    }>
      <CheckoutContent />
    </Suspense>
  )
}
