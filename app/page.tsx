export default function HomePage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="text-center space-y-6 px-4">
        <h1 className="text-6xl font-bold">Oops!</h1>
        <p className="text-2xl text-muted-foreground">
          What are you looking for?
        </p>
        <p className="text-lg text-muted-foreground max-w-md">
          This page doesn&apos;t have much to show. If you&apos;re looking to purchase art,
          you&apos;ll need a checkout link with an art piece ID.
        </p>
      </div>
    </div>
  )
}
