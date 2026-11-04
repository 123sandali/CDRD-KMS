function App() {
  return (
    <>
    <div className="min-h-screen bg-cdrd-background">

      {/* Top Bar */}
      <div className="bg-cdrd-navy px-8 py-3 text-sm text-white">
        CENTRE FOR DEFENCE RESEARCH AND DEVELOPMENT
      </div>

      {/* Orange Accent */}
      <div className="h-1 bg-cdrd-orange"></div>

      {/* Header */}
      <header className="border-b border-gray-200 bg-white px-8 py-6">
        <h1 className="text-2xl font-bold text-cdrd-navy">
          CDRD Knowledge Hub
        </h1>

        <p className="text-sm text-cdrd-muted">
          Internal Publication Management & Knowledge Sharing
        </p>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl p-8">

        <h2 className="mb-4 text-3xl font-bold text-cdrd-navy">
          Welcome to CDRD Knowledge Hub
        </h2>

        <p className="mb-8 text-cdrd-muted">
          A centralized platform for research publications
          and institutional knowledge sharing.
        </p>

        <div className="rounded-xl bg-cdrd-navy p-10 text-white">

          <h3 className="mb-3 text-2xl font-semibold">
            Preserve Research. Share Knowledge.
          </h3>

          <p className="mb-6">
            Explore approved research publications and
            contribute to institutional knowledge.
          </p>

          <button className="rounded-lg bg-cdrd-orange px-6 py-3 font-semibold text-white hover:opacity-90">
            Explore Knowledge Library
          </button>

        </div>

      </main>

    </div>
    </>
  );
}

export default App;