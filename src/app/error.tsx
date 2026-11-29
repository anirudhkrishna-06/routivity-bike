"use client";

import { BikeLoader } from "@/components/bike-loader";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="auth-page">
      <section className="auth-card create-success" role="alert">
        <BikeLoader />
        <h1>That page needs a quick refresh.</h1>
        <p>Your data was not lost. Please try loading this step again.</p>
        <button className="auth-submit" type="button" onClick={() => reset()}>
          Try again
        </button>
      </section>
    </main>
  );
}
