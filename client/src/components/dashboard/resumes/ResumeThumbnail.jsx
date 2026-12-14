import ResumeDocument from './ResumeDocument'
import { normaliseContent } from '../../../utils/resumeContent'

const ResumeThumbnail = ({ title, content, pageSize, className = 'w-full' }) => (
  <div aria-hidden="true" className={`pointer-events-none shrink-0 select-none ${className}`}>
    <ResumeDocument title={title} content={normaliseContent(content)} pageSize={pageSize} />
  </div>
)

export default ResumeThumbnail
