import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Dumbbell,
  Lock,
  Salad,
  TrendingUp,
  ShieldCheck,
} from "lucide-react";

export default function LandingPage() {
  const features = [
    {
      icon: Salad,
      title: "Tamil Nadu Nutrition Engine",
      desc: "Personalized veg, eggetarian & non-veg meal plans using affordable local Tamil Nadu foods with INR budget controls.",
    },
    {
      icon: Dumbbell,
      title: "Daily Workout Builder",
      desc: "Goal-driven training splits, editable daily sessions, exercise library, and live athlete gym performance tracking.",
    },
    {
      icon: TrendingUp,
      title: "Body Progress Analytics",
      desc: "Append-only measurement history, body fat trends, before/after photo comparisons, and PDF progress reports.",
    },
    {
      icon: Lock,
      title: "Database-Enforced Medical Privacy",
      desc: "Restricted prescription & clinician administration logs protected by PostgreSQL RLS—never exposed to athlete accounts.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#08090B] text-white flex flex-col">
      {/* Navbar */}
      <header className="border-b border-[#272B32] bg-[#08090B]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#C6FF45] text-[#08090B] flex items-center justify-center">
              <Activity className="w-5 h-5 stroke-[2.5]" />
            </div>
            <span className="font-bold tracking-tight text-lg">
              ATHLETIX <span className="text-[#C6FF45]">PRO</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-[#C6FF45] hover:bg-[#d2ff6b] text-[#08090B] font-semibold text-sm px-4 py-2 transition-colors"
            >
              Sign In
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="relative overflow-hidden py-20 md:py-28 px-6">
          <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[820px] h-[380px] rounded-full bg-[#C6FF45]/10 blur-[150px]" />
          <div className="max-w-5xl mx-auto text-center relative z-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#272B32] bg-[#121419] px-4 py-1.5 text-xs font-medium text-[#C6FF45] mb-6">
              <ShieldCheck className="w-3.5 h-3.5" />
              TRAIN SMART. TRACK EVERYTHING. BUILD BETTER.
            </div>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight leading-[1.08] mb-6">
              Precision Athlete Management{" "}
              <span className="text-[#C6FF45]">Built for Elite Coaches</span>
            </h1>
            <p className="text-base md:text-lg text-[#90949E] max-w-2xl mx-auto mb-10 leading-relaxed">
              Manage individual athletes, generate budget-aware Tamil Nadu diet
              plans, program daily workouts, track body recomposition, and
              enforce strict medical record privacy—all in one cinematic
              platform.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#C6FF45] hover:bg-[#d2ff6b] text-[#08090B] font-semibold px-7 py-3.5 transition-all lime-glow"
              >
                Launch Dashboard with Google
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#272B32] bg-[#121419] hover:bg-[#191C22] text-white font-medium px-7 py-3.5 transition-colors"
              >
                Athlete Portal Login
              </Link>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="max-w-7xl mx-auto px-6 pb-24">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-[#272B32] bg-[#121419] p-6 hover:border-[#3A404A] transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#191C22] border border-[#272B32] flex items-center justify-center text-[#C6FF45] mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-semibold text-base mb-2">{f.title}</h3>
                  <p className="text-sm text-[#90949E] leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#272B32] py-6 px-6 text-center text-xs text-[#90949E]">
        ATHLETIX PRO &bull; Built with Next.js, Supabase PostgreSQL RLS &amp;
        Google OAuth
      </footer>
    </div>
  );
}
