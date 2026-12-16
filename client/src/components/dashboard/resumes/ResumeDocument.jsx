import { getPageSize } from "../../../utils/pageSizes";

const hasText = (value) => typeof value === "string" && value.trim() !== "";
const hasEntry = (item) => Object.values(item || {}).some(hasText);

const ResumeDocument = ({ title, content, articleRef, pageSize }) => {
  const { personal, headline, summary, experience, education, skills } =
    content;
  const page = getPageSize(pageSize);
  const contactDetails = [
    personal.email,
    personal.phone,
    personal.location,
    personal.website,
  ].filter(Boolean);
  const hasDetails =
    Object.values(personal).some(hasText) || hasText(headline);
  const hasSummary = hasText(summary);
  return (
    <article
      ref={articleRef}
      data-resume-preview={articleRef ? "" : undefined}
      data-page-size={page.id}
      style={{ aspectRatio: `${page.widthMm} / ${page.heightMm}` }}
      className="@container mx-auto w-full max-w-155 overflow-hidden bg-white select-none p-[7%] text-slate-800 shadow-xl shadow-slate-950/15"
      aria-label={`${title || "Resume"} ${page.label} preview`}
    >
      <header
        data-preview-section="details"
        data-preview-empty={hasDetails ? undefined : ""}
        className="border-b-2 border-slate-800 pb-[3%] text-center"
      >
        <h2 className="text-[6cqw] font-bold tracking-tight">
          {personal.fullName || "Your name"}
        </h2>
        {headline ? (
          <p className="mt-1 text-[2.4cqw] font-medium uppercase tracking-[0.16em] text-slate-600">
            {headline}
          </p>
        ) : null}
        {contactDetails.length ? (
          <p className="mt-2 flex flex-wrap justify-center gap-x-2 text-[1.95cqw] text-slate-500">
            {contactDetails.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </p>
        ) : null}
      </header>
      <div className="mt-[4%] space-y-[3%] text-[2.04cqw] leading-relaxed">
        <PreviewSection
          title="Profile"
          sectionId="summary"
          isEmpty={!hasSummary}
          exportExclude={!hasSummary}
        >
          {hasSummary
            ? summary
            : "Add a professional summary from the editing sidebar."}
        </PreviewSection>
        {experience.length ? (
          <PreviewSection
            title="Experience"
            sectionId="experience"
            isEmpty={!experience.some(hasEntry)}
          >
            {experience.map((item, index) => (
              <div key={index} className="mb-2">
                <div className="flex justify-between gap-2 font-semibold">
                  <span>
                    {item.role || "Role"}
                    {item.company ? ` · ${item.company}` : ""}
                  </span>
                  <span className="shrink-0 font-normal text-slate-500">
                    {[item.startDate, item.endDate].filter(Boolean).join(" – ")}
                  </span>
                </div>
                {item.description ? (
                  <p className="text-slate-600">{item.description}</p>
                ) : null}
              </div>
            ))}
          </PreviewSection>
        ) : null}
        {education.length ? (
          <PreviewSection
            title="Education"
            sectionId="education"
            isEmpty={!education.some(hasEntry)}
          >
            {education.map((item, index) => (
              <div key={index} className="mb-1">
                <span className="font-semibold">{item.degree || "Degree"}</span>
                {item.school ? ` · ${item.school}` : ""}
                <span className="float-right text-slate-500">
                  {[item.startDate, item.endDate].filter(Boolean).join(" – ")}
                </span>
              </div>
            ))}
          </PreviewSection>
        ) : null}
        {skills.length ? (
          <PreviewSection
            title="Skills"
            sectionId="skills"
            isEmpty={!skills.some(hasText)}
          >
            {skills.join(" · ")}
          </PreviewSection>
        ) : null}
      </div>
    </article>
  );
};

const PreviewSection = ({
  title,
  sectionId,
  isEmpty = false,
  exportExclude = false,
  children,
}) => (
  <section
    data-preview-section={sectionId}
    data-preview-empty={isEmpty ? "" : undefined}
    data-export-exclude={exportExclude ? "" : undefined}
  >
    <h3 className="mb-1 border-b border-slate-300 pb-0.5 text-[0.85em] font-bold uppercase tracking-[0.14em] text-slate-700">
      {title}
    </h3>
    <div>{children}</div>
  </section>
);

export default ResumeDocument;
