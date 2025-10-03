import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, Share2, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Property {
  id: string;
  name: string;
  type: string;
}

interface Causacion {
  id: string;
  month: number;
  year: number;
  amount: number;
  status: string;
}

const Payments = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [properties, setProperties] = useState<Property[]>([]);
  const [selectedProperty, setSelectedProperty] = useState<string>("");
  const [availableCausaciones, setAvailableCausaciones] = useState<Causacion[]>([]);
  const [selectedCausaciones, setSelectedCausaciones] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchProperties();
  }, []);

  useEffect(() => {
    if (selectedProperty) {
      fetchCausaciones(selectedProperty);
    }
  }, [selectedProperty]);

  const fetchProperties = async () => {
    const { data } = await supabase
      .from("properties")
      .select("id, name, type")
      .order("name");

    setProperties(data || []);
  };

  const fetchCausaciones = async (propertyId: string) => {
    const { data } = await supabase
      .from("causaciones")
      .select("*")
      .eq("property_id", propertyId)
      .eq("status", "PENDING")
      .order("year")
      .order("month");

    setAvailableCausaciones(data || []);
    setSelectedCausaciones([]);
  };

  const handleToggleCausacion = (causacionId: string) => {
    setSelectedCausaciones(prev =>
      prev.includes(causacionId)
        ? prev.filter(id => id !== causacionId)
        : [...prev, causacionId]
    );
  };

  const getMonthName = (month: number) => {
    const months = [
      "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
      "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
    ];
    return months[month - 1];
  };

  const calculateTotal = () => {
    return availableCausaciones
      .filter(c => selectedCausaciones.includes(c.id))
      .reduce((sum, c) => sum + parseFloat(c.amount.toString()), 0);
  };

  const handleGeneratePayment = async () => {
    if (!selectedProperty || selectedCausaciones.length === 0) {
      toast({
        title: "Error",
        description: "Selecciona una propiedad y al menos un mes",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      const selectedCausacionesData = availableCausaciones.filter(c =>
        selectedCausaciones.includes(c.id)
      );

      const monthsPaid = selectedCausacionesData.map(c => ({
        month: c.month,
        year: c.year,
        amount: c.amount,
      }));

      const { data: payment, error: paymentError } = await supabase
        .from("payments")
        .insert({
          property_id: selectedProperty,
          amount: calculateTotal(),
          months_paid: monthsPaid,
          payment_date: new Date().toISOString(),
        })
        .select()
        .single();

      if (paymentError) throw paymentError;

      for (const causacionId of selectedCausaciones) {
        await supabase
          .from("causaciones")
          .update({ status: "PAID" })
          .eq("id", causacionId);
      }

      toast({
        title: "¡Pago generado!",
        description: "El documento de pago ha sido creado exitosamente",
      });

      const propertyData = properties.find(p => p.id === selectedProperty);
      const paymentText = `
*RECIBO DE PAGO DE ADMINISTRACIÓN*

Propiedad: ${propertyData?.name}
Fecha: ${new Date().toLocaleDateString("es-CO")}

Detalle:
${selectedCausacionesData.map(c => 
  `${getMonthName(c.month)} ${c.year}: $${parseFloat(c.amount.toString()).toLocaleString("es-CO")}`
).join("\n")}

*Total: $${calculateTotal().toLocaleString("es-CO")}*
      `.trim();

      if (navigator.share) {
        await navigator.share({
          title: "Recibo de Pago",
          text: paymentText,
        });
      } else {
        navigator.clipboard.writeText(paymentText);
        toast({
          title: "Copiado",
          description: "El recibo ha sido copiado al portapapeles",
        });
      }

      setSelectedProperty("");
      setSelectedCausaciones([]);
      setAvailableCausaciones([]);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <Button variant="ghost" onClick={() => navigate("/")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver al panel
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle>Generar Pago</CardTitle>
            <CardDescription>
              Selecciona una propiedad y los meses a pagar para generar el documento
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium">Propiedad</label>
              <Select value={selectedProperty} onValueChange={setSelectedProperty}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona una propiedad" />
                </SelectTrigger>
                <SelectContent>
                  {properties.map((property) => (
                    <SelectItem key={property.id} value={property.id}>
                      {property.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedProperty && availableCausaciones.length > 0 && (
              <div className="space-y-4">
                <label className="text-sm font-medium">Meses a pagar</label>
                <div className="space-y-3 max-h-96 overflow-y-auto border rounded-lg p-4">
                  {availableCausaciones.map((causacion) => (
                    <div
                      key={causacion.id}
                      className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50"
                    >
                      <div className="flex items-center gap-3">
                        <Checkbox
                          id={causacion.id}
                          checked={selectedCausaciones.includes(causacion.id)}
                          onCheckedChange={() => handleToggleCausacion(causacion.id)}
                        />
                        <label
                          htmlFor={causacion.id}
                          className="cursor-pointer font-medium"
                        >
                          {getMonthName(causacion.month)} {causacion.year}
                        </label>
                      </div>
                      <span className="font-medium">
                        ${parseFloat(causacion.amount.toString()).toLocaleString("es-CO")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedProperty && availableCausaciones.length === 0 && (
              <p className="text-center text-muted-foreground py-8">
                No hay meses pendientes de pago
              </p>
            )}

            {selectedCausaciones.length > 0 && (
              <div className="border-t pt-6 space-y-4">
                <div className="flex justify-between items-center text-lg font-bold">
                  <span>Total a pagar:</span>
                  <span className="text-primary">
                    ${calculateTotal().toLocaleString("es-CO")}
                  </span>
                </div>

                <Button
                  onClick={handleGeneratePayment}
                  disabled={loading}
                  className="w-full"
                  size="lg"
                >
                  <Share2 className="w-4 h-4 mr-2" />
                  {loading ? "Generando..." : "Generar y Compartir Pago"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default Payments;