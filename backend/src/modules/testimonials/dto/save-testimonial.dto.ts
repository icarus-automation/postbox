import { CreateTestimonialDTO } from './create-testimonial.dto';

// The same fields as a new one. An optional field left out stays as it is, and
// null clears it. isPublished left out keeps the testimonial in its state.
export class SaveTestimonialDTO extends CreateTestimonialDTO {}
