import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

/** A category title that shows its English name on hover. */
export function EnglishTooltip({
  name,
  nameEn,
  showName = false,
  className,
}: {
  name: string
  nameEn: string
  /** Also show the full title, for places where it may be cut off. */
  showName?: boolean
  className?: string
}) {
  if (!nameEn) return <span className={className}>{name}</span>
  return (
    <Tooltip>
      <TooltipTrigger render={<span className={className} />}>
        {name}
      </TooltipTrigger>
      <TooltipContent>
        <span className="flex flex-col">
          <span lang="en">{nameEn}</span>
          {showName && name !== nameEn && (
            <span className="opacity-70">{name}</span>
          )}
        </span>
      </TooltipContent>
    </Tooltip>
  )
}
