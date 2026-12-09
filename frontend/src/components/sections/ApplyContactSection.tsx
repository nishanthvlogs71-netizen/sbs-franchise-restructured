"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  Mail,
  MapPin,
  Phone,
  Send,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import {
  applicationForm,
  finalCta,
  fullAddress,
  siteConfig,
} from "@/data/site";
import { phpApiEndpoint } from "@/lib/phpApi";
import {
  ApiError,
  allowsEmailFallback,
  apiErrorFromResponse,
  readApiJson,
  unreachableMessage,
} from "@/lib/apiErrors";

const enquirySchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name."),
  email: z.string().trim().email("Please enter a valid email address."),
  phone: z
    .string()
    .trim()
    .min(10, "Please enter a valid 10-digit phone number.")
    .max(16, "Phone number looks too long."),
  cityState: z
    .string()
    .trim()
    .min(2, "Please enter your city and state."),
  profile: z.string().min(1, "Please select your current profile."),
  plan: z.string().min(1, "Please select a franchise plan."),
  message: z.string().trim().optional(),
});

type EnquiryValues = z.infer<typeof enquirySchema>;

type SubmissionState = {
  values: EnquiryValues;
  referenceCode?: string;
  mailDelivered: boolean;
  backendSaved: boolean;
  statusMessage: string;
};

const inputClasses =
  "mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 text-base text-navy-900 outline-none transition focus:border-royal-600 focus:bg-white sm:text-sm";

export default function ApplyContactSection() {
  const [submission, setSubmission] = useState<SubmissionState | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EnquiryValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      cityState: "",
      profile: applicationForm.profileOptions[0],
      plan: applicationForm.planOptions[0],
      message: "",
    },
  });

  useEffect(() => {
    const onPlanSelected = (event: Event) => {
      const customEvent = event as CustomEvent<string>;
      if (customEvent.detail) {
        setValue("plan", customEvent.detail, { shouldValidate: true });
      }
    };

    window.addEventListener("sbs:select-plan", onPlanSelected);
    return () => {
      window.removeEventListener("sbs:select-plan", onPlanSelected);
    };
  }, [setValue]);

  const onSubmit = async (data: EnquiryValues) => {
    setSubmitError(null);
    const endpoint = phpApiEndpoint("/api/submit-enquiry.php");

    // Shown only when the enquiry was NOT saved and the visitor can email it instead.
    const offerEmailFallback = (error: ApiError) => {
      setSubmitError(error.message);
      setSubmission({
        values: data,
        mailDelivered: false,
        backendSaved: false,
        statusMessage:
          "Your enquiry was NOT saved on our server. You can send these details to our team by email instead.",
      });
    };

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    } catch {
      offerEmailFallback(new ApiError("unreachable", unreachableMessage(endpoint)));
      return;
    }

    try {
      const payload = await readApiJson<{
        success?: boolean;
        referenceCode?: string;
        mailDelivered?: boolean;
        message?: string;
        errors?: unknown;
      }>(response, endpoint);

      if (!response.ok || !payload.success) {
        throw apiErrorFromResponse(response.status, payload, {
          fallback: "Unable to submit enquiry.",
        });
      }

      setSubmission({
        values: data,
        referenceCode: payload.referenceCode,
        mailDelivered: Boolean(payload.mailDelivered),
        backendSaved: true,
        statusMessage:
          payload.message ||
          "Your franchise enquiry has been saved and routed to our team.",
      });
    } catch (err) {
      const error =
        err instanceof ApiError
          ? err
          : new ApiError("client", "Unable to submit enquiry.");

      if (allowsEmailFallback(error.kind)) {
        offerEmailFallback(error);
        return;
      }

      // Validation or other rejection: keep the form open so the visitor can fix it.
      for (const [field, message] of Object.entries(error.fieldErrors)) {
        if (field in enquirySchema.shape) {
          setError(field as keyof EnquiryValues, { type: "server", message });
        }
      }
      setSubmitError(error.message);
    }
  };

  const buildMailtoHref = (data: EnquiryValues) => {
    const subject = encodeURIComponent(
      `Franchise Enquiry – ${data.plan} (${data.fullName})`
    );
    const body = encodeURIComponent(
      [
        `Full Name: ${data.fullName}`,
        `Email: ${data.email}`,
        `Phone: ${data.phone}`,
        `City & State: ${data.cityState}`,
        `Profile: ${data.profile}`,
        `Selected Plan: ${data.plan}`,
        `Notes: ${data.message || "N/A"}`,
      ].join("\n")
    );
    return `mailto:${siteConfig.mailRouting.to}?cc=${encodeURIComponent(siteConfig.mailRouting.cc)}&subject=${subject}&body=${body}`;
  };

  return (
    <section
      id="apply"
      className="section-padding relative isolate overflow-hidden bg-brand-gradient text-white"
    >
      {/* Background decoration */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="absolute inset-0 bg-grid-pattern"
          style={{
            maskImage:
              "radial-gradient(ellipse at center, black 20%, transparent 75%)",
            WebkitMaskImage:
              "radial-gradient(ellipse at center, black 20%, transparent 75%)",
          }}
        />
        <div className="absolute -left-24 top-0 size-80 rounded-full bg-royal-500/25 blur-3xl sm:size-96" />
        <div className="absolute -right-24 bottom-0 size-80 rounded-full bg-gold-400/15 blur-3xl sm:size-96" />
      </div>

      <div className="container-page">
        {/* Final CTA Heading */}
        <SectionHeading
          theme="dark"
          eyebrow={finalCta.eyebrow}
          title={finalCta.title}
          highlight={finalCta.highlight}
          description={finalCta.subtitle}
        />

        <Reveal className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-4">
          <Button
            href="#franchise-form"
            size="lg"
            withArrow
            className="w-full sm:w-auto"
          >
            {finalCta.primaryButton}
          </Button>
          <Button
            href="#contact"
            variant="outline"
            size="lg"
            className="w-full sm:w-auto"
          >
            {finalCta.secondaryButton}
          </Button>
        </Reveal>

        {/* Application Form + Contact Details Grid */}
        <div className="mt-10 grid items-start gap-6 sm:mt-14 sm:gap-8 lg:grid-cols-12">
          {/* Franchise Enquiry Form */}
          <Reveal className="lg:col-span-7">
            <div
              id="franchise-form"
              className="rounded-card border border-line bg-white p-5 text-ink shadow-card-hover sm:p-8"
            >
              <h3 className="text-xl font-bold text-navy-900 sm:text-2xl">
                {applicationForm.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
                {applicationForm.description}
              </p>

              {submission ? (
                <div className="mt-6 rounded-2xl border border-royal-200 bg-royal-50 p-5 sm:p-6">
                  <div className="flex items-start gap-3">
                    {submission.backendSaved ? (
                      <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-royal-600" />
                    ) : (
                      <AlertTriangle className="mt-0.5 size-6 shrink-0 text-gold-600" />
                    )}
                    <div>
                      <h4 className="font-display text-lg font-bold text-navy-900">
                        {submission.backendSaved
                          ? `Enquiry Submitted (${submission.referenceCode})`
                          : `Enquiry Ready for ${submission.values.fullName}`}
                      </h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted">
                        {submission.statusMessage}
                      </p>
                      <p className="mt-2 text-xs text-muted">
                        Mail routing:{" "}
                        <strong className="text-navy-900">
                          TO: {siteConfig.mailRouting.to}
                        </strong>{" "}
                        •{" "}
                        <strong className="text-navy-900">
                          CC: {siteConfig.mailRouting.cc}
                        </strong>
                      </p>
                      {submitError && (
                        <p className="mt-2 text-xs font-medium text-amber-800">
                          {submitError}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    {!submission.mailDelivered && (
                      <Button
                        href={buildMailtoHref(submission.values)}
                        variant="primary"
                        withArrow
                        className="w-full sm:w-auto"
                      >
                        Send Mail Now
                      </Button>
                    )}
                    <Button
                      variant="outlineDark"
                      className="w-full sm:w-auto"
                      onClick={() => {
                        setSubmission(null);
                        setSubmitError(null);
                        reset();
                      }}
                    >
                      Submit Another Enquiry
                    </Button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit(onSubmit)}
                  noValidate
                  className="mt-6 space-y-4 sm:space-y-5"
                >
                  <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                    <div>
                      <label
                        htmlFor="fullName"
                        className="block text-sm font-semibold text-navy-900"
                      >
                        Full Name *
                      </label>
                      <input
                        id="fullName"
                        type="text"
                        placeholder="Your full name"
                        {...register("fullName")}
                        className={inputClasses}
                      />
                      {errors.fullName && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors.fullName.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="phone"
                        className="block text-sm font-semibold text-navy-900"
                      >
                        Phone Number *
                      </label>
                      <input
                        id="phone"
                        type="tel"
                        inputMode="tel"
                        placeholder="+91 98765 43210"
                        {...register("phone")}
                        className={inputClasses}
                      />
                      {errors.phone && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors.phone.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                    <div>
                      <label
                        htmlFor="email"
                        className="block text-sm font-semibold text-navy-900"
                      >
                        Email Address *
                      </label>
                      <input
                        id="email"
                        type="email"
                        inputMode="email"
                        placeholder="you@example.com"
                        {...register("email")}
                        className={inputClasses}
                      />
                      {errors.email && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors.email.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="cityState"
                        className="block text-sm font-semibold text-navy-900"
                      >
                        City & State *
                      </label>
                      <input
                        id="cityState"
                        type="text"
                        placeholder="e.g., Erode, Tamil Nadu"
                        {...register("cityState")}
                        className={inputClasses}
                      />
                      {errors.cityState && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors.cityState.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                    <div>
                      <label
                        htmlFor="profile"
                        className="block text-sm font-semibold text-navy-900"
                      >
                        Your Profile *
                      </label>
                      <select
                        id="profile"
                        {...register("profile")}
                        className={inputClasses}
                      >
                        {applicationForm.profileOptions.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                      {errors.profile && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors.profile.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="plan"
                        className="block text-sm font-semibold text-navy-900"
                      >
                        Preferred Franchise Plan *
                      </label>
                      <select
                        id="plan"
                        {...register("plan")}
                        className={inputClasses}
                      >
                        {applicationForm.planOptions.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                      {errors.plan && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors.plan.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="message"
                      className="block text-sm font-semibold text-navy-900"
                    >
                      Business Background / Message (Optional)
                    </label>
                    <textarea
                      id="message"
                      rows={3}
                      placeholder="Tell us about your business goals, target city, or questions..."
                      {...register("message")}
                      className={inputClasses}
                    />
                  </div>

                  {submitError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                    >
                      {submitError}
                    </p>
                  )}

                  <Button
                    type="submit"
                    size="lg"
                    fullWidth
                    loading={isSubmitting}
                  >
                    <Send className="size-4" />
                    Submit Franchise Enquiry
                  </Button>
                </form>
              )}
            </div>
          </Reveal>

          {/* Official Contact Card */}
          <Reveal delay={0.1} className="lg:col-span-5">
            <aside
              id="contact"
              className="glass rounded-card p-5 shadow-card-hover sm:p-8"
            >
              <span className="inline-block rounded-full bg-gold-400/20 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-gold-300">
                Contact Our Team
              </span>

              <h3 className="mt-4 font-display text-xl font-bold uppercase tracking-tight text-white sm:text-2xl">
                {siteConfig.name}
              </h3>
              <p className="mt-1 text-sm font-medium text-gold-300 sm:text-base">
                {siteConfig.subtitle}
              </p>
              <p className="mt-1 text-xs text-royal-100/75 sm:text-sm">
                {siteConfig.tagline}
              </p>

              <ul className="mt-6 space-y-4 border-t border-white/15 pt-5 sm:mt-7 sm:space-y-5 sm:pt-6">
                <li className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-gold-400">
                    <Globe className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-royal-200/70 sm:text-xs">
                      Website
                    </p>
                    <a
                      href={siteConfig.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 block break-all text-sm font-medium text-white transition hover:text-gold-300 sm:text-base"
                    >
                      {siteConfig.url}
                    </a>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-gold-400">
                    <Mail className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-royal-200/70 sm:text-xs">
                      Email
                    </p>
                    <a
                      href={`mailto:${siteConfig.email}`}
                      className="mt-0.5 block break-all text-sm font-medium text-white transition hover:text-gold-300 sm:text-base"
                    >
                      {siteConfig.email}
                    </a>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-gold-400">
                    <Phone className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-royal-200/70 sm:text-xs">
                      Phone
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-white sm:text-base">
                      {siteConfig.phones.map((phone, idx) => (
                        <span key={phone.tel} className="inline-flex items-center gap-2">
                          {idx > 0 && <span className="text-white/40">|</span>}
                          <a
                            href={`tel:${phone.tel}`}
                            className="transition hover:text-gold-300"
                          >
                            {phone.display}
                          </a>
                        </span>
                      ))}
                    </div>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-gold-400">
                    <MapPin className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-royal-200/70 sm:text-xs">
                      Office Address
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-royal-100/90 sm:text-base">
                      {fullAddress}
                    </p>
                  </div>
                </li>
              </ul>
            </aside>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
