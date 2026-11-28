import { z } from "zod";



export const recipeValidation = z.object({
  title: z
    .string({ required_error: "عنوان الوصفة مطلوب" })
    .trim()
    .min(1, "عنوان الوصفة مطلوب")
    .max(100, "العنوان يجب ألا يتجاوز 100 حرف"),

  description: z
    .string({ required_error: "وصف الوصفة مطلوب" })
    .trim()
    .min(1, "وصف الوصفة مطلوب")
    .max(500, "الوصف يجب ألا يتجاوز 500 حرف"),

  ingredients: z
    .array(z.string().trim().min(1, "المكون لا يمكن أن يكون فارغاً"), {
      required_error: "يجب إدراج مكون واحد على الأقل",
    })
    .min(1, "يجب إدراج مكون واحد على الأقل"),

  instructions: z
    .array(z.string().trim().min(1, "الخطوة لا يمكن أن تكون فارغة"), {
      required_error: "خطوات التحضير مطلوبة",
    })
    .min(1, "خطوات التحضير مطلوبة"),

  category: z
    .enum(
      [
        "وجبات خفيفة",
        "حلويات",
        "شاي و مشروبات تقليدية",
        "سلطات ومقبلات",
        "أطباق رئيسية",
      ],
      {
        errorMap: () => ({ message: "التصنيف غير صالح" }),
      }
    )
    .optional(),

  status: z
    .enum(["مسودة", "منشورة"], {
      errorMap: () => ({ message: 'الحالة يجب أن تكون "مسودة" أو "منشورة"' }),
    })
    .optional(),

  level: z
    .enum(["سهل", "متوسط", "صعب"], {
      errorMap: () => ({ message: "مستوى الصعوبة غير صالح" }),
    })
    .optional(),

  Number_of_ingredients: z.coerce
    .number()
    .int()
    .nonnegative("عدد المكونات يجب ألا يكون سالباً")
    .optional(),

  cookTime: z.coerce
    .number()
    .nonnegative("وقت الطهي يجب ألا يكون سالباً")
    .optional(),

  servings: z.coerce
    .number()
    .positive("عدد الأفراد يجب أن يكون أكبر من الصفر")
    .optional(),

  image: z.string().optional(),
});

export const updateRecipeValidation = recipeValidation.partial();