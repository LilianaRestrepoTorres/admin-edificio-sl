import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Building2, LogOut, FileText, DollarSign, Calendar } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Property {
  id: string;
  type: string;
  name: string;
  owner: {
    name: string;
    email: string;
  } | null;
  lastPayment: string | null;
  totalDebt: number;
  pendingMonths: number;
}

const Overview = () => {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
      }
    };
    checkAuth();
    fetchProperties();
  }, [navigate]);

  const fetchProperties = async () => {
    try {
      const { data: propertiesData, error: propertiesError } = await supabase
        .from("properties")
        .select(`
          id,
          type,
          name,
          owners (
            name,
            email
          )
        `);

      if (propertiesError) throw propertiesError;

      const propertiesWithDetails = await Promise.all(
        (propertiesData || []).map(async (property: any) => {
          const { data: causaciones } = await supabase
            .from("causaciones")
            .select("*")
            .eq("property_id", property.id)
            .order("created_at", { ascending: false });

          const { data: payments } = await supabase
            .from("payments")
            .select("*")
            .eq("property_id", property.id)
            .order("payment_date", { ascending: false })
            .limit(1);

          const pendingCausaciones = causaciones?.filter(c => c.status === "PENDING") || [];
          const totalDebt = pendingCausaciones.reduce((sum, c) => sum + parseFloat(c.amount.toString()), 0);
          const lastPayment = payments && payments.length > 0 
            ? new Date(payments[0].payment_date).toLocaleDateString("es-CO")
            : null;

          return {
            id: property.id,
            type: property.type,
            name: property.name,
            owner: property.owners,
            lastPayment,
            totalDebt,
            pendingMonths: pendingCausaciones.length,
          };
        })
      );

      setProperties(propertiesWithDetails);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "No se pudieron cargar las propiedades",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      APARTMENT: "Apartamento",
      LOCAL: "Local",
      PARKING_LOT: "Parqueadero",
    };
    return labels[type] || type;
  };

  const getTypeVariant = (type: string): "default" | "secondary" | "outline" => {
    const variants: Record<string, "default" | "secondary" | "outline"> = {
      APARTMENT: "default",
      LOCAL: "secondary",
      PARKING_LOT: "outline",
    };
    return variants[type] || "default";
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Building2 className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Administración de Edificio</h1>
              <p className="text-sm text-muted-foreground">Panel de control</p>
            </div>
          </div>
          <Button variant="outline" onClick={handleSignOut}>
            <LogOut className="w-4 h-4 mr-2" />
            Salir
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid gap-6 md:grid-cols-3 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Propiedades</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-primary" />
                <span className="text-3xl font-bold">{properties.length}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Deuda Total</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-destructive" />
                <span className="text-3xl font-bold">
                  ${properties.reduce((sum, p) => sum + p.totalDebt, 0).toLocaleString("es-CO")}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Acciones Rápidas</CardTitle>
            </CardHeader>
            <CardContent className="flex gap-2">
              <Button onClick={() => navigate("/payments")} size="sm">
                <FileText className="w-4 h-4 mr-2" />
                Pagos
              </Button>
              <Button onClick={() => navigate("/documents")} variant="outline" size="sm">
                Documentos
              </Button>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Propiedades</CardTitle>
            <CardDescription>
              Vista general de todas las propiedades registradas
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">Cargando...</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Propietario</TableHead>
                    <TableHead>Último Pago</TableHead>
                    <TableHead>Meses Pendientes</TableHead>
                    <TableHead className="text-right">Deuda Total</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {properties.map((property) => (
                    <TableRow 
                      key={property.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => navigate(`/property/${property.id}`)}
                    >
                      <TableCell className="font-medium">{property.name}</TableCell>
                      <TableCell>
                        <Badge variant={getTypeVariant(property.type)}>
                          {getTypeLabel(property.type)}
                        </Badge>
                      </TableCell>
                      <TableCell>{property.owner?.name || "Sin asignar"}</TableCell>
                      <TableCell>{property.lastPayment || "Sin pagos"}</TableCell>
                      <TableCell>
                        {property.pendingMonths > 0 ? (
                          <Badge variant="destructive">{property.pendingMonths}</Badge>
                        ) : (
                          <Badge variant="outline" className="bg-success/10 text-success border-success/20">
                            Al día
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        ${property.totalDebt.toLocaleString("es-CO")}
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm">
                          Ver detalles
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default Overview;