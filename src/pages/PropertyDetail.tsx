import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Mail, Phone, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface PropertyDetail {
  id: string;
  type: string;
  name: string;
  owner: {
    name: string;
    email: string;
    phone_number: string | null;
    identification: string;
  } | null;
}

interface Causacion {
  id: string;
  month: number;
  year: number;
  amount: number;
  status: string;
  created_at: string;
}

interface Payment {
  id: string;
  amount: number;
  payment_date: string;
  months_paid: any;
  notes: string | null;
}

const PropertyDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [property, setProperty] = useState<PropertyDetail | null>(null);
  const [causaciones, setCausaciones] = useState<Causacion[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPropertyDetails();
  }, [id]);

  const fetchPropertyDetails = async () => {
    try {
      const { data: propertyData, error: propertyError } = await supabase
        .from("properties")
        .select(`
          id,
          type,
          name,
          owners (
            name,
            email,
            phone_number,
            identification
          )
        `)
        .eq("id", id)
        .single();

      if (propertyError) throw propertyError;

      const formattedProperty = {
        ...propertyData,
        owner: propertyData.owners,
      };

      const { data: causacionesData } = await supabase
        .from("causaciones")
        .select("*")
        .eq("property_id", id)
        .order("year", { ascending: false })
        .order("month", { ascending: false });

      const { data: paymentsData } = await supabase
        .from("payments")
        .select("*")
        .eq("property_id", id)
        .order("payment_date", { ascending: false });

      setProperty(formattedProperty);
      setCausaciones(causacionesData || []);
      setPayments(paymentsData || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "No se pudieron cargar los detalles",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getMonthName = (month: number) => {
    const months = [
      "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
      "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
    ];
    return months[month - 1];
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "destructive" | "outline", label: string }> = {
      PENDING: { variant: "outline", label: "Pendiente" },
      PAID: { variant: "default", label: "Pagado" },
      OVERDUE: { variant: "destructive", label: "Vencido" },
    };
    const config = variants[status] || variants.PENDING;
    return (
      <Badge 
        variant={config.variant}
        className={status === "PAID" ? "bg-success/10 text-success border-success/20" : ""}
      >
        {config.label}
      </Badge>
    );
  };

  const totalDebt = causaciones
    .filter(c => c.status === "PENDING")
    .reduce((sum, c) => sum + parseFloat(c.amount.toString()), 0);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div>Cargando...</div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div>Propiedad no encontrada</div>
      </div>
    );
  }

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

      <main className="container mx-auto px-4 py-8">
        <div className="grid gap-6 md:grid-cols-3 mb-8">
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="text-2xl">{property.name}</CardTitle>
              <CardDescription>
                {property.type === "APARTMENT" && "Apartamento"}
                {property.type === "LOCAL" && "Local"}
                {property.type === "PARKING_LOT" && "Parqueadero"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {property.owner ? (
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-muted-foreground">Propietario</p>
                    <p className="font-medium">{property.owner.name}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="w-4 h-4 text-muted-foreground" />
                      <span>{property.owner.email}</span>
                    </div>
                    {property.owner.phone_number && (
                      <div className="flex items-center gap-2 text-sm">
                        <Phone className="w-4 h-4 text-muted-foreground" />
                        <span>{property.owner.phone_number}</span>
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Identificación</p>
                    <p className="font-medium">{property.owner.identification}</p>
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground">Sin propietario asignado</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">Deuda Total</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-destructive">
                ${totalDebt.toLocaleString("es-CO")}
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                {causaciones.filter(c => c.status === "PENDING").length} meses pendientes
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Causaciones</CardTitle>
              <CardDescription>Historial de cargos mensuales</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Periodo</TableHead>
                    <TableHead>Monto</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {causaciones.map((causacion) => (
                    <TableRow key={causacion.id}>
                      <TableCell>
                        {getMonthName(causacion.month)} {causacion.year}
                      </TableCell>
                      <TableCell className="font-medium">
                        ${parseFloat(causacion.amount.toString()).toLocaleString("es-CO")}
                      </TableCell>
                      <TableCell>{getStatusBadge(causacion.status)}</TableCell>
                    </TableRow>
                  ))}
                  {causaciones.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No hay causaciones registradas
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Historial de Pagos</CardTitle>
              <CardDescription>Pagos realizados</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Monto</TableHead>
                    <TableHead>Meses</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>
                        {new Date(payment.payment_date).toLocaleDateString("es-CO")}
                      </TableCell>
                      <TableCell className="font-medium">
                        ${parseFloat(payment.amount.toString()).toLocaleString("es-CO")}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {Array.isArray(payment.months_paid) 
                          ? payment.months_paid.length
                          : "-"} mes(es)
                      </TableCell>
                    </TableRow>
                  ))}
                  {payments.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No hay pagos registrados
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default PropertyDetail;