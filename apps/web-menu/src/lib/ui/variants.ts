import { cva, type VariantProps } from 'class-variance-authority';

/**
 * Typed component variants (D9). CVA builds the class string; UnoCSS
 * (presetWind3) generates the utilities. Reused by seating + KDS surfaces so
 * status colors stay consistent and conditional-class soup stays out of markup.
 */
export const statusBadge = cva(
	'inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap',
	{
		variants: {
			status: {
				available: 'bg-emerald-50 text-emerald-700',
				occupied: 'bg-rose-50 text-rose-700',
				reserved: 'bg-amber-50 text-amber-700',
				cleaning: 'bg-stone-100 text-stone-600'
			}
		},
		defaultVariants: { status: 'available' }
	}
);

export type TableStatus = NonNullable<VariantProps<typeof statusBadge>['status']>;

/** Order lifecycle states → board column tint (used by the KDS in Milestone D). */
export const orderState = cva('rounded-lg border p-3 text-sm', {
	variants: {
		state: {
			submitted: 'border-amber-200 bg-amber-50',
			preparing: 'border-sky-200 bg-sky-50',
			ready: 'border-emerald-200 bg-emerald-50',
			completed: 'border-stone-200 bg-stone-50'
		}
	},
	defaultVariants: { state: 'submitted' }
});
