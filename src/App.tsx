import Calculator from './components/Calculator';

export default function App() {
  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 font-sans flex flex-col overflow-hidden">
      {/* Header Section */}
      <header className="h-20 px-6 md:px-10 border-b border-neutral-200 flex items-center justify-between bg-white w-full">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-neutral-800">CharLimit Pro</h1>
          <p className="text-xs text-neutral-500 uppercase tracking-widest hidden sm:block">Localization Expansion Calculator</p>
        </div>
        <div className="flex gap-4 items-center">
          <span className="text-xs text-neutral-400 font-medium hidden sm:block">PROJECT: DESIGN_SYSTEM_V2</span>
          <div className="w-8 h-8 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center">
            <span className="text-[10px] font-bold text-neutral-600">JD</span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 p-6 md:p-10 mx-auto w-full max-w-7xl">
        <Calculator />
      </main>

      {/* Footer / Status Bar */}
      <footer className="h-12 px-6 md:px-10 bg-white border-t border-neutral-200 flex items-center justify-between w-full">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500"></div>
            <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">W3C Standard Compliance</span>
          </div>
        </div>
        <div className="text-[10px] font-medium text-neutral-400 italic hidden sm:block">
          Note: Calculations assume Latin-1 standard average glyph widths.
        </div>
      </footer>
    </div>
  );
}
