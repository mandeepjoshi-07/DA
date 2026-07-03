"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Calculator,
  User,
  Mail,
  Phone,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import PhoneInput from "@/components/common/PhoneInput";

interface LeadCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: () => void;
}

export function FreeCalculatorLeadModal({
  isOpen,
  onClose,
  onVerified,
}: LeadCaptureModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [isLoading, setIsLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    otp: "",
  });

  const [errors, setErrors] = useState({
    name: "",
    email: "",
    phone: "",
    otp: "",
  });

  // Handle dialog close
  const handleClose = () => {
    // reset state when closed without verification
    setStep(1);
    setFormData({ name: "", email: "", phone: "", otp: "" });
    setErrors({ name: "", email: "", phone: "", otp: "" });
    onClose();
  };

  // Handle field change
  const handleChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // clear error for that field
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const validateStep1 = () => {
    let isValid = true;
    const newErrors = {
      name: "",
      email: "",
      phone: "",
      otp: "",
    };

    if (!formData.name.trim()) {
      newErrors.name = "Full name is required";
      isValid = false;
    }

    if (!formData.email.trim() || !/^\S+@\S+\.\S+$/.test(formData.email)) {
      newErrors.email = "Valid email is required";
      isValid = false;
    }

    const phoneDigitsOnly = formData.phone.replace(/\D/g, "");
    
    // Check if phone is empty, doesn't start with +, or doesn't have enough digits
    if (!formData.phone.trim()) {
      newErrors.phone = "Phone number is required";
      isValid = false;
    } else if (!formData.phone.startsWith("+")) {
      newErrors.phone = "Please select a country code";
      isValid = false;
    } else if (phoneDigitsOnly.length < 7) {
      newErrors.phone = "Please enter a valid phone number";
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleSendOTP = async () => {
    if (!validateStep1()) return;

    setIsLoading(true);
    try {
      const response = await fetch("/api/calculations/lead/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        if (data.bypassed) {
          toast.success("Verification successful!");
          // Persist verification status for future visits
          try {
            localStorage.setItem("freeCalcLeadVerified", "true");
          } catch {
            // Ignore storage errors
          }
          onVerified();
          onClose(); // Instantly close the dialog
        } else {
          toast.success(data.message);
          setStep(2);
        }
      } else {
        toast.error(data.message || "Failed to send OTP.");
      }
    } catch (error) {
      console.error(error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!formData.otp.trim()) {
      setErrors((prev) => ({ ...prev, otp: "OTP is required" }));
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/calculations/lead/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.email,
          otp: formData.otp,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        toast.success("Verification successful!");
        // Persist verification status for future visits
        try {
          localStorage.setItem("freeCalcLeadVerified", "true");
        } catch {
          // Ignore storage errors
        }
        onVerified();
      } else {
        toast.error(data.message || "Invalid OTP.");
        setErrors((prev) => ({ ...prev, otp: data.message || "Invalid OTP" }));
      }
    } catch (error) {
      console.error(error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        className="sm:max-w-md"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className="text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-blue-100">
            <Calculator className="h-6 w-6 text-blue-600" />
          </div>
          <DialogTitle className="mt-4">Free Access to duct sizes</DialogTitle>
          <DialogDescription className="mt-2 text-sm text-gray-500">
            {step === 1
              ? "Please provide your details below to get instant access to the calculations."
              : "We've sent a 6-digit code to your email. Enter it below to verify."}
          </DialogDescription>
        </DialogHeader>

        {step === 1 ? (
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="flex items-center gap-2">
                Full Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleChange("name", e.target.value)}
                placeholder="Enter your full name"
                className={errors.name ? "border-red-500" : ""}
              />
              {errors.name && (
                <p className="text-xs text-red-500">{errors.name}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center gap-2">
                Email Address <span className="text-red-500">*</span>
              </Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleChange("email", e.target.value)}
                placeholder="your@email.com"
                className={errors.email ? "border-red-500" : ""}
              />
              {errors.email && (
                <p className="text-xs text-red-500">{errors.email}</p>
              )}
            </div>

            <div className="space-y-2">
              <PhoneInput
                label="Phone Number"
                value={formData.phone}
                onChange={(value) => handleChange("phone", value)}
                placeholder="Enter your phone number"
                showFlags={true}
                autoDetectCountry={true}
                showSuccessMessage={false}
                required
                error={errors.phone}
              />
            </div>

            <Button
              className="w-full mt-4 bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center gap-2"
              onClick={handleSendOTP}
              disabled={isLoading}
            >
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Send Access Code <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="otp" className="text-center block">
                Enter Verification Code <span className="text-red-500">*</span>
              </Label>
              <Input
                id="otp"
                type="text"
                maxLength={6}
                value={formData.otp}
                onChange={(e) =>
                  handleChange("otp", e.target.value.replace(/\D/g, ""))
                }
                placeholder="123456"
                className={`text-center tracking-[0.5em] font-mono text-xl ${errors.otp ? "border-red-500" : ""}`}
              />
              {errors.otp && (
                <p className="text-xs text-red-500 text-center mt-1">
                  {errors.otp}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 mt-4">
              <Button
                className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                onClick={handleVerifyOTP}
                disabled={isLoading || formData.otp.length < 6}
              >
                {isLoading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Verify & Calculate
              </Button>
              <Button
                variant="ghost"
                className="w-full text-sm text-gray-500 hover:text-gray-700"
                onClick={() => setStep(1)}
                disabled={isLoading}
              >
                Back to edit details
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
