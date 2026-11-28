import { BasketQuotePanel } from '@/modules/catalog/components/BasketQuotePanel';
import { QueryProvider } from '@/components/shared/QueryProvider';
// src/modules/user/reservas/components/ReservationWizard.tsx

import { cn } from '@/lib/utils';
import { useCartStore } from '@/modules/cart/store/cartStore';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  CheckCircle2,
  ChefHat,
  CreditCard,
  Loader2,
  User,
  Utensils,
} from 'lucide-react';
import { useReservationWizard } from '../hooks/useReservationWizard';
import { Step1Contact } from '../steps/Step1Contact';
import { Step2Menu } from '../steps/Step2Menu';
import { Step3Logistics } from '../steps/Step3Logistics';
import { Step4Payment } from '../steps/Step4Payment';

const STEPS = [
  { id: 1, label: 'Contacto', desc: 'Datos del titular', icon: User },
  { id: 2, label: 'Menú', desc: 'Selección culinaria', icon: Utensils },
  { id: 3, label: 'Evento', desc: 'Logística', icon: Calendar },
  { id: 4, label: 'Garantía', desc: 'Asegurar fecha', icon: CreditCard },
];

function ReservationWizardContent() {
  const wizard = useReservationWizard();
  const cart = useCartStore((s) => s.cart);
  const cartTotal =
    wizard.cartTotal ??
    cart.reduce(
      (acc, item) =>
        acc + (Number(item.price) || 0) * (Number(item.quantity) || 1),
      0,
    );
  const legalAccepted = !!(
    wizard.formData.acceptedTerms && wizard.formData.acceptedPrivacy
  );

  return (
    <div className="w-full max-w-4xl mx-auto mt-6 px-4 sm:px-0 relative">
      <div
        className="rounded-2xl shadow-2xl overflow-hidden transition-all duration-300
        bg-[#fffdf9] border-[#e0d5c5] dark:bg-zinc-950 dark:border-amber-500/20 border"
      >
        {/* Header */}
        <Header />

        {/* Stepper */}
        <Stepper currentStep={wizard.currentStep} />

        {wizard.catalogError && (
          <div role="alert" className="p-4 text-destructive">
            No se pudo cargar el catálogo o las promociones.{' '}
            <button onClick={wizard.retryCatalog} className="underline">
              Reintentar
            </button>
          </div>
        )}
        {/* Contenido */}
        <div className="min-h-[420px] px-6 md:px-10 py-8 relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={wizard.currentStep}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
              className="w-full"
            >
              {wizard.currentStep === 1 && (
                <Step1Contact
                  formData={wizard.formData}
                  handleChange={wizard.handleChange}
                />
              )}
              {wizard.currentStep === 2 && (
                <Step2Menu
                  products={wizard.products}
                  activePromos={wizard.activePromos}
                  isLoading={wizard.isLoadingProducts}
                />
              )}
              {wizard.currentStep === 3 && (
                <Step3Logistics
                  formData={wizard.formData}
                  handleChange={wizard.handleChange}
                  wizard={wizard}
                />
              )}
              {wizard.currentStep === 4 && (
                <>
                  <Step4Payment
                    formData={wizard.formData}
                    setFormData={wizard.setFormData}
                    cartTotal={cartTotal}
                    cart={cart}
                    goToStep={wizard.setCurrentStep}
                  />
                  <BasketQuotePanel items={cart} />
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navegación */}
        <NavBar
          currentStep={wizard.currentStep}
          totalSteps={STEPS.length}
          prevStep={wizard.prevStep}
          nextStep={wizard.nextStep}
          submitReservation={wizard.submitReservation}
          isLoading={wizard.isLoadingSubmit}
          legalAccepted={legalAccepted}
        />
      </div>
    </div>
  );
}

// ─── Header ───
const Header = () => (
  <div className="relative px-8 md:px-10 pt-10 pb-8 border-b border-border bg-muted/30 dark:bg-zinc-900/50 dark:border-zinc-800/50">
    <div className="flex items-center gap-2 mb-4">
      <ChefHat className="w-4 h-4 text-ember" />
      <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-ember">
        DeParraSpitz Catering
      </span>
    </div>
    <h1 className="text-3xl md:text-4xl font-serif text-foreground">
      Reserva tu <span className="italic text-ember">evento exclusivo</span>
    </h1>
    <p className="text-sm mt-2 text-muted-foreground font-light">
      Diseña tu propuesta de alta cocina en cuatro pasos guiados.
    </p>
  </div>
);

// ─── Stepper ───
const Stepper = ({ currentStep }: { currentStep: number }) => (
  <div className="flex items-start justify-center px-6 md:px-10 pt-6 pb-2 bg-card dark:bg-zinc-950">
    {STEPS.map((step, idx) => {
      const isActive = currentStep === step.id;
      const isCompleted = currentStep > step.id;
      const Icon = step.icon;

      return (
        <div
          key={step.id}
          className="flex flex-col items-center flex-1 relative"
        >
          {idx < STEPS.length - 1 && (
            <div className="absolute top-5 left-[calc(50%+20px)] h-[2px] w-[calc(100%-40px)] bg-muted dark:bg-zinc-800 rounded-full">
              <div
                className="h-full bg-ember rounded-full transition-all duration-500"
                style={{ width: isCompleted ? '100%' : '0%' }}
              />
            </div>
          )}
          <div
            className={cn(
              'w-10 h-10 rounded-full flex items-center justify-center z-10 border transition-all',
              isActive &&
                'bg-ember border-ember text-char-deep shadow-[0_0_15px_rgba(245,158,11,0.3)]',
              isCompleted && 'bg-ember/10 border-ember/30 text-ember',
              !isActive &&
                !isCompleted &&
                'bg-muted border-border text-muted-foreground dark:bg-zinc-900 dark:border-zinc-800 dark:text-zinc-600',
            )}
          >
            {isCompleted ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <Icon className="w-4 h-4" />
            )}
          </div>
          <span
            className={cn(
              'text-[10px] tracking-widest uppercase font-bold mt-3 hidden md:block',
              isActive && 'text-ember',
              isCompleted && 'text-muted-foreground',
              !isActive &&
                !isCompleted &&
                'text-muted-foreground/40 dark:text-zinc-600',
            )}
          >
            {step.label}
          </span>
        </div>
      );
    })}
  </div>
);

// ─── NavBar ───
const NavBar = ({
  currentStep,
  totalSteps,
  prevStep,
  nextStep,
  submitReservation,
  isLoading,
  legalAccepted,
}: {
  currentStep: number;
  totalSteps: number;
  prevStep: () => void;
  nextStep: () => void;
  submitReservation: () => Promise<void>;
  isLoading: boolean;
  legalAccepted: boolean;
}) => (
  <div className="flex items-center justify-between p-6 bg-muted/30 dark:bg-zinc-900/80 border-t border-border dark:border-zinc-800">
    <button
      onClick={prevStep}
      disabled={currentStep === 1 || isLoading}
      className={cn(
        'px-6 py-2.5 rounded-lg text-sm font-bold transition-all',
        currentStep === 1
          ? 'opacity-0 pointer-events-none'
          : 'text-muted-foreground hover:text-foreground bg-muted hover:bg-border dark:bg-zinc-800 dark:hover:bg-zinc-700',
      )}
    >
      Atrás
    </button>

    {currentStep < totalSteps ? (
      <button
        onClick={nextStep}
        className="px-6 py-2.5 bg-ember hover:brightness-110 text-char-deep font-bold rounded-lg text-sm transition-colors"
      >
        Continuar
      </button>
    ) : (
      <div className="flex flex-col items-end gap-1">
        {!legalAccepted && (
          <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
            Acepta los términos para confirmar
          </p>
        )}
        <button
          onClick={submitReservation}
          disabled={isLoading || !legalAccepted}
          title={
            !legalAccepted
              ? 'Debes aceptar los Términos y Política de Privacidad'
              : undefined
          }
          className="px-6 py-2.5 bg-ember hover:brightness-110 text-char-deep font-bold rounded-lg text-sm flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CreditCard className="w-4 h-4" />
          )}
          Confirmar y Enviar reserva
        </button>
      </div>
    )}
  </div>
);
export default function ReservationWizard() {
  return (
    <QueryProvider>
      <ReservationWizardContent />
    </QueryProvider>
  );
}
