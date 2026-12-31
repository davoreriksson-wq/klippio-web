import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  HelpCircle,
  Mail,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';

export type InfoModalSection = 'how-it-works' | 'privacy' | 'terms' | 'contact';

const SECTION_TABS: Array<{ id: InfoModalSection; label: string }> = [
  { id: 'how-it-works', label: 'Så funkar det' },
  { id: 'privacy', label: 'Integritetspolicy' },
  { id: 'terms', label: 'Användarvillkor' },
  { id: 'contact', label: 'Kontakt & Feedback' },
];

const CONTACT_EMAIL = 'davor.eriksson@gmail.com';
const CONTROLLER_NAME = 'Davor Radic Eriksson';

interface AppFooterProps {
  onOpenSection: (section: InfoModalSection) => void;
}

export function AppFooter({ onOpenSection }: AppFooterProps) {
  return (
    <footer className="no-print mt-auto border-t border-m3-outline-variant/40 bg-m3-surface">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-m3-on-surface-variant">
        <nav
          aria-label="Information och juridik"
          className="flex flex-wrap items-center justify-center sm:justify-start gap-x-1 gap-y-1"
        >
          {SECTION_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenSection(item.id)}
              className="px-2.5 py-1.5 rounded-full text-xs text-m3-on-surface-variant hover:text-m3-on-surface hover:bg-m3-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-primary/50 transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <p className="text-[11px] text-m3-on-surface-variant/85 text-center sm:text-right">
          Innehållet genereras av AI och kan innehålla fel.
        </p>
      </div>
    </footer>
  );
}

interface AppInfoModalProps {
  section: InfoModalSection | null;
  onChangeSection: (section: InfoModalSection) => void;
  onClose: () => void;
}

export function AppInfoModal({ section, onChangeSection, onClose }: AppInfoModalProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!section) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [section, onClose]);

  useEffect(() => {
    if (!section) return;
    setCopiedEmail(false);
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
  }, [section]);

  useEffect(() => {
    if (section) {
      closeButtonRef.current?.focus();
    }
  }, [section !== null]);

  if (!section) return null;

  const activeTab = SECTION_TABS.find((t) => t.id === section) ?? SECTION_TABS[0];

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 sm:p-6 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-m3-sheet text-m3-on-surface rounded-[28px] shadow-2xl my-auto max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 shrink-0 space-y-3.5 border-b border-m3-outline-variant/35">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-m3-primary-container text-m3-on-primary-container flex items-center justify-center shrink-0">
                {section === 'how-it-works' && <HelpCircle className="w-5 h-5" strokeWidth={2} />}
                {section === 'privacy' && <Shield className="w-5 h-5" strokeWidth={2} />}
                {section === 'terms' && <FileText className="w-5 h-5" strokeWidth={2} />}
                {section === 'contact' && <Mail className="w-5 h-5" strokeWidth={2} />}
              </div>
              <div className="min-w-0">
                <h2 id="info-modal-title" className="font-headline text-xl text-m3-on-surface">
                  {activeTab.label}
                </h2>
                <p className="text-xs text-m3-on-surface-variant mt-0.5">
                  Klippio · Användarinformation och villkor
                </p>
              </div>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Stäng fönstret"
              className="w-9 h-9 rounded-full flex items-center justify-center bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-high hover:text-m3-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-primary/50 transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>

          {/* Quick section navigation tabs */}
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Välj informationssektion"
          >
            {SECTION_TABS.map((tab) => {
              const isSelected = tab.id === section;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onChangeSection(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-primary/50 cursor-pointer ${
                    isSelected
                      ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                      : 'bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-container-high hover:text-m3-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div
          ref={scrollAreaRef}
          className="overflow-y-auto px-6 py-5 space-y-5 text-xs sm:text-sm leading-relaxed text-m3-on-surface"
        >
          {section === 'how-it-works' && (
            <>
              <p className="text-m3-on-surface-variant">
                Klippio hjälper dig att samla, logga, filtrera och exportera information om dina
                filmklipp – oavsett om du importerar teknisk data från MediaInfo eller för
                anteckningar direkt under och efter inspelning.
              </p>

              {/* 3 enkla steg */}
              <section className="space-y-2.5">
                <h3 className="font-headline text-sm text-m3-on-surface">
                  Så kommer du igång i 3 enkla steg
                </h3>
                <ol className="space-y-2.5">
                  <li className="p-3.5 rounded-2xl bg-m3-shell flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <div>
                      <div className="font-bold text-m3-on-surface">
                        Skapa ett projekt
                      </div>
                      <p className="text-xs text-m3-on-surface-variant mt-0.5">
                        Börja med att skapa en projektmapp på startsidan. Inne i projektet kan du
                        fylla i grundinfo som beskrivning, team/roller och generella
                        kamerainställningar.
                      </p>
                    </div>
                  </li>

                  <li className="p-3.5 rounded-2xl bg-m3-shell flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <div>
                      <div className="font-bold text-m3-on-surface">
                        Lägg till eller importera filmklipp
                      </div>
                      <p className="text-xs text-m3-on-surface-variant mt-0.5">
                        Dra och släpp en eller flera MediaInfo <span className="font-mono">.json</span>-filer
                        för att automatiskt läsa in upplösning, FPS, codec och ljud — eller skapa
                        en logg manuellt. Lägg till datum, medverkande personer, betyg och egna
                        anteckningar.
                      </p>
                    </div>
                  </li>

                  <li className="p-3.5 rounded-2xl bg-m3-shell flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <div>
                      <div className="font-bold text-m3-on-surface">
                        Filtrera, synka och exportera till PDF
                      </div>
                      <p className="text-xs text-m3-on-surface-variant mt-0.5">
                        Använd sök, filter och sortering för att snabbt hitta rätt tagningar. Logga
                        in med Google för att nå dina projekt på flera enheter, och exportera valda
                        klipp som en ren, liggande A4-PDF.
                      </p>
                    </div>
                  </li>
                </ol>
              </section>

              {/* 3 konkreta exempel */}
              <section className="space-y-2.5">
                <h3 className="font-headline text-sm text-m3-on-surface">
                  3 exempel på hur du kan använda Klippio
                </h3>
                <div className="grid grid-cols-1 gap-2.5">
                  <div className="p-3.5 rounded-2xl bg-m3-surface-container space-y-1">
                    <div className="flex items-center gap-2 font-bold text-xs text-m3-on-surface">
                      <Sparkles className="w-3.5 h-3.5 text-m3-secondary shrink-0" strokeWidth={2} />
                      <span>Intervjuer och dokumentärprojekt</span>
                    </div>
                    <p className="text-xs text-m3-on-surface-variant">
                      Tagga vilka personer som syns i varje klipp och vilket datum tagningen gjordes,
                      så kan du senare filtrera fram alla intervjuklipp med en viss person på några
                      sekunder.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-m3-surface-container space-y-1">
                    <div className="flex items-center gap-2 font-bold text-xs text-m3-on-surface">
                      <Sparkles className="w-3.5 h-3.5 text-m3-secondary shrink-0" strokeWidth={2} />
                      <span>Snabb teknisk överblick efter inspelningsdag</span>
                    </div>
                    <p className="text-xs text-m3-on-surface-variant">
                      Importera MediaInfo JSON-filer från minneskortet för att samla alla klipp på
                      ett ställe och filtrera på t.ex. 50 fps, 4K eller specifik färgprofil inför
                      redigering.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-m3-surface-container space-y-1">
                    <div className="flex items-center gap-2 font-bold text-xs text-m3-on-surface">
                      <Sparkles className="w-3.5 h-3.5 text-m3-secondary shrink-0" strokeWidth={2} />
                      <span>Klippblad till redigerare eller kund</span>
                    </div>
                    <p className="text-xs text-m3-on-surface-variant">
                      Betygsätt dina bästa tagningar som <em>Usable</em> eller markera dem som
                      favoriter, skriv dina anteckningar och exportera bara utvalda klipp till en
                      lättläst PDF.
                    </p>
                  </div>
                </div>
              </section>

              {/* Viktigt att tänka på */}
              <div className="p-4 rounded-2xl bg-m3-tertiary-container/45 text-m3-on-surface flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-m3-tertiary shrink-0 mt-0.5" strokeWidth={2} />
                <div className="space-y-1 text-xs">
                  <div className="font-bold">Bra att tänka på</div>
                  <p className="text-m3-on-surface/90">
                    Granska alltid viktig information, inläst metadata och eventuella AI-genererade
                    svar innan du använder dem vidare. Skicka aldrig in känsliga personuppgifter
                    (som personnummer, hälsouppgifter, lösenord eller sekretessbelagd information)
                    i anteckningar eller inmatningsfält.
                  </p>
                </div>
              </div>
            </>
          )}

          {section === 'privacy' && (
            <>
              <p className="text-m3-on-surface-variant">
                Din integritet är viktig för oss. Här förklarar vi på ett enkelt sätt vilka
                uppgifter som hanteras när du använder Klippio och vilka rättigheter du har enligt
                GDPR.
              </p>

              <section className="p-4 rounded-2xl bg-m3-shell space-y-1.5 text-xs">
                <h3 className="font-headline text-sm text-m3-on-surface">
                  Personuppgiftsansvarig
                </h3>
                <p className="text-m3-on-surface-variant">
                  Ansvarig för hanteringen av uppgifter är{' '}
                  <strong className="text-m3-on-surface">{CONTROLLER_NAME}</strong>. Vid frågor om
                  integritet eller begäran enligt GDPR når du oss på{' '}
                  <strong className="text-m3-on-surface">{CONTACT_EMAIL}</strong>.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-headline text-sm text-m3-on-surface">
                  Google-inloggning och åtkomst
                </h3>
                <p className="text-xs text-m3-on-surface-variant">
                  Appen kan användas lokalt direkt i din webbläsare utan inloggning. För att ge
                  säker åtkomst och synka dina projekt mellan olika enheter använder appen{' '}
                  <strong className="text-m3-on-surface">Google-inloggning</strong> (via Google
                  Firebase Authentication). Vi ser aldrig ditt Google-lösenord.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-headline text-sm text-m3-on-surface">
                  Vilka uppgifter som hanteras
                </h3>
                <ul className="list-disc pl-5 space-y-1 text-xs text-m3-on-surface-variant">
                  <li>
                    <strong className="text-m3-on-surface">Kontouppgifter:</strong> Namn,
                    e-postadress och profilbild från ditt Google-konto när du väljer att logga in.
                  </li>
                  <li>
                    <strong className="text-m3-on-surface">Användarinnehåll:</strong> De projekt,
                    filmloggar, anteckningar, personnamn, tekniska uppgifter samt eventuella
                    promptar eller texter som du själv matar in och sparar i appen.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-headline text-sm text-m3-on-surface">
                  AI-bearbetning och datalagring
                </h3>
                <p className="text-xs text-m3-on-surface-variant">
                  När AI-funktioner används bearbetas de texter och promptar du skickar in av en
                  AI-tjänst från Google (<strong className="text-m3-on-surface">Google Gemini / AI Studio</strong>).
                  Vid inloggning lagras dina sparade projekt och loggar i Google Cloud Firestore
                  kopplat till ditt konto så att bara du har åtkomst till dem. Skicka aldrig in
                  känsliga personuppgifter i tjänsten.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-headline text-sm text-m3-on-surface">
                  Ingen försäljning av data
                </h3>
                <p className="text-xs text-m3-on-surface-variant">
                  Ingen personlig data eller innehåll du skapar i Klippio säljs någonsin vidare till
                  tredje part eller används för riktad reklam.
                </p>
              </section>

              <section className="p-4 rounded-2xl bg-m3-surface-container space-y-1.5 text-xs">
                <h3 className="font-headline text-sm text-m3-on-surface">
                  Radering av data och dina rättigheter (GDPR)
                </h3>
                <p className="text-m3-on-surface-variant">
                  Enligt GDPR har du rätt att få veta vilka uppgifter som finns lagrade om dig,
                  begära rättelse eller få ditt konto och all din data helt raderad. Du kan radera
                  dina projekt direkt i appen, eller mejla oss på{' '}
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="font-bold text-m3-primary underline hover:opacity-85"
                  >
                    {CONTACT_EMAIL}
                  </a>{' '}
                  för att begära fullständig radering av ditt konto och dina uppgifter.
                </p>
              </section>
            </>
          )}

          {section === 'terms' && (
            <>
              <p className="text-m3-on-surface-variant">
                Genom att använda Klippio godkänner du nedanstående användarvillkor. Vi har hållit
                dem korta och tydliga så att det är lätt att förstå vad som gäller.
              </p>

              <section className="space-y-1.5">
                <h3 className="font-headline text-sm text-m3-on-surface">
                  1. Regler för användning
                </h3>
                <p className="text-xs text-m3-on-surface-variant">
                  Du får endast använda tjänsten för lagliga ändamål. Det är inte tillåtet att lägga
                  in eller sprida olagligt, kränkande eller skadligt innehåll, eller att missbruka
                  tjänsten (till exempel genom automatiserad överbelastning eller försök att kringgå
                  säkerhetsmekanismer).
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-headline text-sm text-m3-on-surface">
                  2. Tillhandahålls &rdquo;i befintligt skick&rdquo;
                </h3>
                <p className="text-xs text-m3-on-surface-variant">
                  Tjänsten tillhandahålls i befintligt skick (&rdquo;as is&rdquo;) utan garantier om
                  oavbruten tillgänglighet eller felfri drift. Tänk på att själv säkerhetskopiera
                  viktigt material och exporterade dokument.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-headline text-sm text-m3-on-surface">
                  3. AI-genererat innehåll och ansvarsbegränsning
                </h3>
                <p className="text-xs text-m3-on-surface-variant">
                  AI-genererade svar eller automatiskt tolkad information kan innehålla fel eller
                  missförstånd. Du ansvarar alltid själv för att kontrollera resultaten. Innehåll i
                  tjänsten utgör aldrig professionell rådgivning — till exempel inom juridik, hälsa
                  eller ekonomi.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-headline text-sm text-m3-on-surface">
                  4. Ändringar av funktioner och kvoter
                </h3>
                <p className="text-xs text-m3-on-surface-variant">
                  Vi utvecklar tjänsten löpande. Funktioner, lagringsutrymme, tekniska kvoter eller
                  dessa villkor kan komma att ändras eller begränsas utan föregående meddelande.
                </p>
              </section>
            </>
          )}

          {section === 'contact' && (
            <>
              <p className="text-m3-on-surface-variant">
                Har du frågor, hittat en bugg, vill lämna förslag på förbättringar eller begära
                radering av ditt konto och din data? Hör gärna av dig!
              </p>

              <div className="p-5 rounded-3xl bg-m3-shell space-y-3">
                <div className="text-xs text-m3-on-surface-variant">Kontakt e-post</div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <a
                    href={`mailto:${CONTACT_EMAIL}?subject=Klippio%20-%20Kontakt%20och%20feedback`}
                    className="font-mono text-sm sm:text-base font-bold text-m3-primary hover:underline break-all"
                  >
                    {CONTACT_EMAIL}
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleCopyEmail()}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-m3-surface-container hover:bg-m3-surface-container-high text-xs font-bold text-m3-on-surface inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-m3-secondary" strokeWidth={2.5} />
                        <span>Kopierad</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>Kopiera adress</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-m3-on-surface-variant">
                  Ansvarig: <strong className="text-m3-on-surface">{CONTROLLER_NAME}</strong>
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3.5 rounded-2xl bg-m3-surface-container space-y-1">
                  <div className="font-bold text-m3-on-surface">Buggrapporter &amp; idéer</div>
                  <p className="text-m3-on-surface-variant">
                    Beskriv gärna kort vad du gjorde och vilken webbläsare eller enhet du använder,
                    så blir det lättare att hjälpa dig snabbt.
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-m3-surface-container space-y-1">
                  <div className="font-bold text-m3-on-surface">Radering av konto / GDPR</div>
                  <p className="text-m3-on-surface-variant">
                    Ange den e-postadress du loggat in med och skriv &rdquo;Radera konto&rdquo; i
                    ämnesraden så tar vi bort dina lagrade uppgifter.
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-m3-shell flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-m3-on-surface-variant hidden sm:inline">
            Tryck på Esc för att stänga
          </span>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto min-h-[40px] px-5 py-2 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-primary/50 transition-opacity cursor-pointer"
          >
            Stäng
          </button>
        </div>
      </div>
    </div>
  );
}
