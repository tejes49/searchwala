// A sample shop. The names are plain English, as in many real catalogues.
export const products = `
Fresh Onion 1 kg
Small Onion 500 g
Country Tomato 500 g
Potato 1 kg
Carrot 500 g
Beetroot 500 g
Drumstick 250 g
Brinjal 500 g
Okra 500 g
Bitter Gourd 500 g
Pumpkin 1 kg
Cucumber 500 g
Green Chilli 100 g
Ginger 250 g
Garlic 250 g
Coriander Leaves Bunch
Curry Leaves Bunch
Mint Leaves Bunch
Coconut 1 pc
Lemon 6 pcs
Banana 1 dozen
Mango 1 kg
Turmeric Powder 200 g
Cumin Seeds 100 g
Mustard Seeds 100 g
Black Pepper 100 g
Cardamom 50 g
Seedless Tamarind 500 g
Iodised Salt 1 kg
White Sugar 1 kg
Organic Jaggery 500 g
Ponni Rice 25 kg
Whole Wheat Flour 5 kg
Semolina 500 g
Toor Dal 1 kg
Chickpea 500 g
Peanut 500 g
Full Cream Milk 1 L
Thick Curd 500 ml
Cow Ghee 500 ml
Eggs 12 pcs
Coconut Oil 1 L
Sesame Oil 1 L
Filter Coffee Powder 200 g
Tea Powder 250 g
River Sand (1 unit)
M-Sand (1 unit)
Red Clay Brick (1000 nos)
Hollow Block 6 inch
OPC 53 Cement 50 kg
TMT Steel Rod 12 mm
Binding Wire 1 kg
20 mm Gravel (1 unit)
Wire Nail 3 inch 1 kg
White Lime Powder 5 kg
Exterior Emulsion Paint 20 L
Wall Putty 20 kg
Copper Wire 90 m
PVC Pipe 1 inch
Floor Tiles 2x2 ft
Plywood Sheet 18 mm
Steel Bucket 15 L
Coir Rope 10 m
Claw Hammer 500 g
`
  .trim()
  .split('\n')
  .map((name, id) => ({ id, name }))
