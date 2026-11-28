import { QueryProvider } from '@/components/shared/QueryProvider';
import { usePublicContact } from '@/modules/shared/hooks/usePublicContact';
import { whatsappLink } from '@/lib/contact';
function WhatsAppContent() {
  const contact = usePublicContact();
  const href = whatsappLink(contact.data?.phone);
  if (!href) return null;
  return (
    <a
      href={href}
      aria-label="Contactar por WhatsApp"
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-6 left-6 z-50 flex items-center justify-center w-14 h-14 bg-[#25D366] hover:bg-[#20ba5a] text-white rounded-full shadow-[0_4px_20px_rgba(37,211,102,0.4)] active:scale-95 transition-all group animate-fade-in-scale"
    >
      <span className="absolute left-16 scale-0 group-hover:scale-100 transition-all bg-zinc-900/90 border border-zinc-800 text-white text-xs font-semibold px-3 py-2 rounded-lg whitespace-nowrap">
        ¿Hablamos? 💬
      </span>
      <svg className="w-7 h-7 fill-current" viewBox="0 0 24 24">
        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.513 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.713-1.457L0 24zm6.59-4.846c1.66.986 3.288 1.447 4.805 1.448 5.422-.002 9.835-4.42 9.838-9.843.002-2.628-1.022-5.1-2.882-6.962C16.505 1.933 14.03.907 11.4.905c-5.43 0-9.843 4.417-9.846 9.843-.001 1.713.465 3.393 1.348 4.885L1.879 21.05l5.768-1.896zM17.02 14.12c-.29-.145-1.72-.85-1.986-.944-.268-.096-.463-.145-.658.145-.195.29-.757.945-.928 1.14-.17.193-.342.217-.633.073-.29-.145-1.228-.453-2.338-1.444-.864-.77-1.447-1.72-1.617-2.012-.17-.29-.018-.447.127-.591.13-.13.29-.34.436-.508.145-.17.195-.29.293-.483.097-.193.048-.36-.024-.507-.073-.145-.658-1.594-.9-2.174-.237-.573-.478-.496-.658-.505-.17-.008-.365-.01-.56-.01s-.51.073-.778.365c-.268.29-1.022.997-1.022 2.43 0 1.434 1.045 2.82 1.19 3.015.145.195 2.057 3.14 4.984 4.403.696.3 1.24.48 1.666.616.7.222 1.338.19 1.843.115.56-.083 1.72-.702 1.962-1.38.243-.678.243-1.258.17-1.38-.072-.122-.268-.194-.56-.34z" />
      </svg>
    </a>
  );
}
export const WhatsAppButton = () => (
  <QueryProvider>
    <WhatsAppContent />
  </QueryProvider>
);
