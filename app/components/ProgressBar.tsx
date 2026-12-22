type ProgressBarProps = {
  progress: number
  className?: string
}

export default function ProgressBar ({ progress, className = '' }: ProgressBarProps) {
  return (
    <div
      role='progressbar'
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
      className={`progress-track ${className}`}
    >
      <div className='progress-fill' style={{ width: `${progress}%` }} />
    </div>
  )
}
